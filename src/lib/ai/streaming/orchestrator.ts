import { and, asc, eq } from "drizzle-orm";

import {
  buildContext,
  ContextTooLargeError,
  resolveContextLimits,
} from "@/lib/ai/context/context-builder";
import { estimateTokens } from "@/lib/ai/context/token-estimator";
import { toProviderHistory } from "@/lib/ai/context/history";
import { mockProvider } from "@/lib/ai/providers/mock";
import { createOpenAICompatibleAdapter } from "@/lib/ai/providers/openai-compatible";
import type {
  ModelDefinition,
  ProviderAdapter,
  ProviderDefinition,
  ProviderMessage,
  ProviderUsage,
} from "@/lib/ai/providers/types";
import { evaluateEligibility } from "@/lib/ai/router/eligibility";
import {
  MODELS,
  getExternalProviderConfig,
  getModelById,
  getModelByKey,
  getProviderBySlug,
  modelDefinitionFromDbRow,
  normalizeProviderSlug,
} from "@/lib/ai/router/registry";
import {
  credentialedProviderSlugs,
  resolveProviderApiKey,
} from "@/lib/db/repositories/provider-credentials";
import { consumeProviderStream, type StreamOutcome } from "./runner";
import { decideAutomaticRetry } from "./retry-policy";
import { ResourceNotFoundError } from "@/lib/auth/guards";
import type { Db } from "@/lib/db/client";
import { getOwnedConversation } from "@/lib/db/repositories/conversations";
import {
  ActiveStreamConflictError,
  createAssistantMessage,
  createUserMessage,
  finalizeAssistantMessage,
  findAssistantReplyForUserMessage,
  findUserMessageByIdempotencyKey,
  forceSetActiveLeafMessage,
  getActiveBranchMessages,
  getMessagePath,
  getOwnedMessageById,
  hasActiveStreamingAssistant,
  isUniqueViolationError,
  transitionAssistantMessage,
  updateAssistantContent,
  type MessageRow,
} from "@/lib/db/repositories/messages";
import { recordUsageLog } from "@/lib/db/repositories/usage";
import { toEffectiveSettings } from "@/lib/db/repositories/settings";
import { getLatestSummary } from "@/lib/db/repositories/summaries";
import { aiModels, aiProviders, providerConsents, userSettings } from "@/lib/db/schema";
import { parseServerEnv } from "@/lib/validation/env";

/**
 * Chat orchestrator (MN-P04-006/007).
 *
 * One turn: verify ownership → idempotency → persist user message →
 * resolve + eligibility-check the model → create assistant record →
 * stream with partial persistence → finalize + usage log. Fallback
 * happens only before the first delta, only when enabled by the user,
 * only to a consented eligible provider, and never to bypass quotas.
 */

export class OrchestratorError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = "OrchestratorError";
    this.code = code;
    this.status = status;
  }
}

export interface ChatTurnInput {
  userId: string;
  conversationId: string;
  content: string;
  mode: "manual" | "auto";
  modelId?: string | null;
  providerSlug?: string | null;
  modelKey?: string | null;
  idempotencyKey: string;
  requestId: string;
  /**
   * Internal (edit/regenerate): stream a reply for an already-persisted
   * user message instead of creating a new user message.
   */
  existingUserMessageId?: string | null;
  /** Internal: idempotency key stored on the assistant row (regenerate). */
  assistantIdempotencyKey?: string | null;
}

export type ChatStreamEvent =
  | {
      type: "message.created";
      conversationId: string;
      userMessageId: string;
      assistantMessageId: string | null;
    }
  | {
      type: "assistant.started";
      assistantMessageId: string;
      provider: string;
      model: string;
    }
  | { type: "delta"; assistantMessageId: string; text: string }
  | { type: "usage"; assistantMessageId: string; usage: ProviderUsage }
  | { type: "context.truncated"; assistantMessageId: string; droppedMessageCount: number }
  | {
      type: "done";
      assistantMessageId: string | null;
      status: "completed" | "cancelled" | "interrupted" | "failed";
    }
  | {
      type: "error";
      assistantMessageId: string | null;
      code: string;
      message: string;
      retryable: boolean;
    };

export type EmitChatEvent = (event: ChatStreamEvent) => void | Promise<void>;

interface ResolvedTarget {
  definition: ModelDefinition;
  provider: ProviderDefinition;
  providerDbId: string | null;
  modelDbId: string | null;
  consented: boolean;
}

interface DbModelRow {
  model: typeof aiModels.$inferSelect;
  slug: string;
  displayName: string;
  providerIsEnabled?: boolean;
  providerRequiresConsent?: boolean;
}

interface DbProviderRow {
  id: string;
  slug: string;
  displayName: string;
  isEnabled: boolean;
  requiresConsent: boolean;
}

/** Registry definition overridden by the DB catalog row when seeded (issue #7). */
function effectiveProvider(
  slug: string,
  dbProviders: readonly DbProviderRow[],
): ProviderDefinition | undefined {
  const registry = getProviderBySlug(slug);
  const row = dbProviders.find((p) => p.slug === slug);
  if (!registry && !row) return undefined;
  if (!row) return registry;
  return {
    slug: row.slug,
    displayName: row.displayName,
    adapterKind: registry?.adapterKind ?? "openai_compatible",
    isEnabled: row.isEnabled,
    // Consent gate can only be tightened by DB, never loosened
    // below the registry definition (security review 2026-12-23).
    requiresConsent: (registry?.requiresConsent ?? false) || row.requiresConsent,
  };
}

async function loadDbProviders(db: Db): Promise<DbProviderRow[]> {
  return db
    .select({
      id: aiProviders.id,
      slug: aiProviders.slug,
      displayName: aiProviders.displayName,
      isEnabled: aiProviders.isEnabled,
      requiresConsent: aiProviders.requiresConsent,
    })
    .from(aiProviders)
    .catch(() => [] as DbProviderRow[]);
}

function definitionFromDbRow(row: DbModelRow): ModelDefinition {
  return modelDefinitionFromDbRow({
    id: row.model.id,
    providerSlug: row.slug,
    modelKey: row.model.modelKey,
    displayName: row.model.displayName,
    contextWindow: row.model.contextWindow,
    maxOutputTokens: row.model.maxOutputTokens,
    capabilities: row.model.capabilities,
    isEnabled: row.model.isEnabled,
    freeEligible: row.model.freeEligible,
    pricingStatus: row.model.pricingStatus,
    inputPricePerMillion: row.model.inputPricePerMillion,
    outputPricePerMillion: row.model.outputPricePerMillion,
    pricingSourceUrl: row.model.pricingSourceUrl,
    pricingVerifiedAt: row.model.pricingVerifiedAt,
  });
}

async function loadDbModels(db: Db): Promise<DbModelRow[]> {
  const rows = await db
    .select({
      model: aiModels,
      slug: aiProviders.slug,
      displayName: aiProviders.displayName,
      providerIsEnabled: aiProviders.isEnabled,
      providerRequiresConsent: aiProviders.requiresConsent,
    })
    .from(aiModels)
    .innerJoin(aiProviders, eq(aiModels.providerId, aiProviders.id))
    // Issue #69: deterministic candidate order for auto-mode and
    // fallback selection (was DB return order).
    .orderBy(asc(aiProviders.slug), asc(aiModels.modelKey), asc(aiModels.id));
  return rows;
}

async function hasConsent(db: Db, userId: string, providerSlug: string): Promise<boolean> {
  const [provider] = await db
    .select({ id: aiProviders.id })
    .from(aiProviders)
    .where(eq(aiProviders.slug, providerSlug))
    .limit(1);
  if (!provider) return false;

  const [consent] = await db
    .select({ revokedAt: providerConsents.revokedAt })
    .from(providerConsents)
    .where(and(eq(providerConsents.userId, userId), eq(providerConsents.providerId, provider.id)))
    .limit(1);

  return Boolean(consent && consent.revokedAt === null);
}

function toTarget(
  definition: ModelDefinition,
  dbRow: DbModelRow | undefined,
  consented: boolean,
  providerOverride?: ProviderDefinition,
): ResolvedTarget | null {
  const provider = providerOverride ?? getProviderBySlug(definition.providerSlug);
  if (!provider) return null;
  return {
    definition,
    provider,
    providerDbId: dbRow ? dbRow.model.providerId : null,
    modelDbId: dbRow?.model.id ?? null,
    consented,
  };
}

interface RoutingSettings {
  defaultProviderId?: string | null;
  defaultModelId?: string | null;
  freeOnly?: boolean;
}

async function resolveTarget(
  db: Db,
  userId: string,
  input: ChatTurnInput,
  conversation: Awaited<ReturnType<typeof getOwnedConversation>>,
  routingSettings?: RoutingSettings | null,
): Promise<ResolvedTarget | null> {
  interface Candidate {
    definition: ModelDefinition;
    dbRow?: DbModelRow;
  }

  const dbModels = await loadDbModels(db).catch(() => [] as DbModelRow[]);
  const dbProviders = await loadDbProviders(db);
  const byUuid = new Map(dbModels.map((r) => [r.model.id, r] as const));
  const providerFor = (slug: string) => effectiveProvider(slug, dbProviders);
  const serverEnv = parseServerEnv(process.env);
  const freeOnly = routingSettings?.freeOnly ?? serverEnv.FREE_ONLY_DEFAULT;
  const pricingMaxAgeDays = serverEnv.PRICING_MAX_AGE_DAYS;

  if (input.mode === "manual") {
    // Explicit modelId (DB uuid) wins; then providerSlug+modelKey; then
    // the conversation's selected model; finally the mock default for
    // unseeded development databases (documented dev fallback, ADR-019).
    if (input.modelId) {
      const row = byUuid.get(input.modelId);
      if (!row) return null;
      const definition = definitionFromDbRow(row);
      return toTarget(
        definition,
        row,
        await hasConsent(db, userId, row.slug),
        providerFor(row.slug),
      );
    }

    if (input.providerSlug && input.modelKey) {
      // DB definition wins when seeded (issue #7); registry is fallback.
      const row = dbModels.find(
        (r) => r.slug === input.providerSlug && r.model.modelKey === input.modelKey,
      );
      const definition = row
        ? definitionFromDbRow(row)
        : getModelByKey(input.providerSlug, input.modelKey);
      if (!definition) return null;
      return toTarget(
        definition,
        row,
        await hasConsent(db, userId, definition.providerSlug),
        providerFor(definition.providerSlug),
      );
    }

    if (conversation?.selectedModelId) {
      const row = byUuid.get(conversation.selectedModelId);
      if (row) {
        const definition = definitionFromDbRow(row);
        return toTarget(
          definition,
          row,
          await hasConsent(db, userId, row.slug),
          providerFor(row.slug),
        );
      }
      // Selected DB model was deleted: fall through to settings defaults.
    }

    if (routingSettings?.defaultModelId) {
      const row = byUuid.get(routingSettings.defaultModelId);
      if (row) {
        const definition = definitionFromDbRow(row);
        return toTarget(
          definition,
          row,
          await hasConsent(db, userId, row.slug),
          providerFor(row.slug),
        );
      }
    }

    if (routingSettings?.defaultProviderId) {
      const providerRow = dbProviders.find((p) => p.id === routingSettings.defaultProviderId);
      if (providerRow) {
        const row = dbModels.find((r) => r.slug === providerRow.slug);
        const definition = row
          ? definitionFromDbRow(row)
          : MODELS.find((m) => m.providerSlug === providerRow.slug);
        if (definition) {
          return toTarget(
            definition,
            row,
            await hasConsent(db, userId, providerRow.slug),
            providerFor(providerRow.slug),
          );
        }
      }
    }

    const fallback = getModelById("mock-fast");
    return fallback ? toTarget(fallback, undefined, true, providerFor("mock")) : null;
  }

  // Auto mode: DB catalog when seeded, otherwise registry constants.
  // Prefer a real external model over the local mock when both are
  // eligible (Gemini enablement, 2026-12-23); mock stays the fallback.
  const candidates: Candidate[] = (
    dbModels.length > 0
      ? dbModels.map((row) => ({ definition: definitionFromDbRow(row), dbRow: row }))
      : MODELS.map((definition) => ({ definition }))
  ).sort(
    (a, b) =>
      Number(a.definition.providerSlug === "mock") -
      Number(b.definition.providerSlug === "mock"),
  );

  const credentialed = await credentialedProviderSlugs(db);
  for (const candidate of candidates) {
    const provider = providerFor(candidate.definition.providerSlug);
    if (!provider) continue;
    // Admin panel: an external model without a saved key cannot run;
    // auto mode must not select it over the mock fallback.
    if (
      candidate.definition.providerSlug !== "mock" &&
      !credentialed.has(normalizeProviderSlug(candidate.definition.providerSlug))
    ) {
      continue;
    }
    const consented = await hasConsent(db, userId, candidate.definition.providerSlug);
    const target = toTarget(candidate.definition, candidate.dbRow, consented, provider);
    if (!target) continue;
    const eligibility = evaluateEligibility(candidate.definition, provider, {
      freeOnly,
      consented,
      requiredCapabilities: ["streaming", "text"],
      pricingMaxAgeDays,
    });
    if (eligibility.eligible) return target;
  }
  return null;
}

interface Candidate {
  definition: ModelDefinition;
  dbRow?: DbModelRow;
}

async function listCandidates(db: Db): Promise<Candidate[]> {
  const dbModels = await loadDbModels(db).catch(() => [] as DbModelRow[]);
  if (dbModels.length > 0) {
    return dbModels.map((row) => ({ definition: definitionFromDbRow(row), dbRow: row }));
  }
  return MODELS.map((definition) => ({ definition }));
}

/**
 * Fallback target search (issue #11): first eligible candidate on a
 * DIFFERENT provider than the failed attempt. Iterates all candidates
 * instead of taking auto mode's first match (which may be the same
 * provider that just failed).
 */
async function findFallbackTarget(
  db: Db,
  userId: string,
  settings: RoutingSettings | null | undefined,
  excludeProviderSlug: string,
): Promise<ResolvedTarget | null> {
  const candidates = await listCandidates(db);
  const dbProviders = await loadDbProviders(db);
  const serverEnv = parseServerEnv(process.env);
  const pricingMaxAgeDays = serverEnv.PRICING_MAX_AGE_DAYS;

  const credentialed = await credentialedProviderSlugs(db);
  for (const candidate of candidates) {
    if (candidate.definition.providerSlug === excludeProviderSlug) continue;
    if (
      candidate.definition.providerSlug !== "mock" &&
      !credentialed.has(normalizeProviderSlug(candidate.definition.providerSlug))
    ) {
      continue;
    }
    const provider = effectiveProvider(candidate.definition.providerSlug, dbProviders);
    if (!provider) continue;
    const consented = await hasConsent(db, userId, candidate.definition.providerSlug);
    const eligibility = evaluateEligibility(candidate.definition, provider, {
      freeOnly: settings?.freeOnly ?? serverEnv.FREE_ONLY_DEFAULT,
      consented,
      requiredCapabilities: ["streaming", "text"],
      pricingMaxAgeDays,
    });
    if (!eligibility.eligible) continue;
    const target = toTarget(candidate.definition, candidate.dbRow, consented, provider);
    if (target) return target;
  }
  return null;
}

async function createAdapterFor(db: Db, target: ResolvedTarget): Promise<ProviderAdapter> {
  if (target.provider.slug === "mock") {
    return mockProvider;
  }
  const config = getExternalProviderConfig(target.provider.slug);
  if (!config) {
    throw new OrchestratorError("PROVIDER_DISABLED", "Unknown provider.", 422);
  }
  const env = parseServerEnv(process.env);
  // Key resolution: encrypted DB key from the admin panel first,
  // legacy OPENAI_COMPATIBLE_* env slot as Gemini fallback.
  const apiKey = await resolveProviderApiKey(db, config.slug);
  if (!apiKey) {
    throw new OrchestratorError(
      "PROVIDER_DISABLED",
      `No API key saved for ${config.displayName}. Add one in the admin panel (/admin/providers).`,
      422,
    );
  }
  try {
    return createOpenAICompatibleAdapter({
      slug: config.slug,
      displayName: config.displayName,
      baseURL: config.baseURL,
      apiKey,
      allowedHosts: config.allowedHosts,
      requestTimeoutMs: env.PROVIDER_REQUEST_TIMEOUT_MS,
    });
  } catch {
    throw new OrchestratorError(
      "PROVIDER_CONFIG_INVALID",
      "The external provider configuration is invalid.",
      422,
    );
  }
}

/**
 * Issue #56: resolve + eligibility-check the target WITHOUT
 * persisting anything, so callers (edit route) can fail before
 * creating branch rows. Returns an error descriptor or null.
 */
export async function preflightChatTarget(
  db: Db,
  input: ChatTurnInput,
): Promise<{ code: string; message: string; status: number } | null> {
  const conversation = await getOwnedConversation(db, input.userId, input.conversationId);
  if (!conversation) return { code: "NOT_FOUND", message: "Resource not found.", status: 404 };
  const settings = toEffectiveSettings(await loadSettings(db, input.userId));
  const target = await resolveTarget(db, input.userId, input, conversation, settings);
  if (!target) {
    return {
      code: "NO_ELIGIBLE_MODEL",
      message: "No eligible model is available for this request.",
      status: 422,
    };
  }
  const serverEnv = parseServerEnv(process.env);
  const eligibility = evaluateEligibility(target.definition, target.provider, {
    freeOnly: settings.freeOnly,
    consented: target.consented,
    requiredCapabilities: ["streaming", "text"],
    pricingMaxAgeDays: serverEnv.PRICING_MAX_AGE_DAYS,
  });
  if (!eligibility.eligible) {
    return {
      code: "MODEL_NOT_ELIGIBLE",
      message: `The selected model is not eligible: ${eligibility.reasons.join(", ")}.`,
      status: 422,
    };
  }
  if (target.provider.slug !== "mock") {
    const credentialed = await credentialedProviderSlugs(db);
    if (!credentialed.has(normalizeProviderSlug(target.provider.slug))) {
      return {
        code: "PROVIDER_DISABLED",
        message: `No API key saved for ${target.provider.displayName}. Add one in the admin panel (/admin/providers).`,
        status: 422,
      };
    }
  }
  return null;
}

async function loadSettings(db: Db, userId: string) {
  const [row] = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);
  return row ?? null;
}

export async function executeChatTurn(
  db: Db,
  input: ChatTurnInput,
  signal: AbortSignal,
  emit: EmitChatEvent,
): Promise<{ status: "completed" | "cancelled" | "interrupted" | "failed" }> {
  const startedAt = Date.now();
  const conversation = await getOwnedConversation(db, input.userId, input.conversationId);
  if (!conversation) {
    throw new ResourceNotFoundError();
  }

  // Issue #22: effective settings apply env defaults
  // (FREE_ONLY_DEFAULT / PROVIDER_FALLBACK_DEFAULT) when the user has
  // never saved a settings row; auto/manual/fallback modes all read
  // the same effective values.
  const serverEnv = parseServerEnv(process.env);
  const settings = toEffectiveSettings(await loadSettings(db, input.userId));
  const freeOnly = settings.freeOnly;
  const fallbackEnabled = settings.fallbackEnabled;

  const emitExistingTurn = async (
    existingUser: MessageRow,
  ): Promise<{ status: "completed" | "cancelled" | "interrupted" | "failed" }> => {
    const existingAssistant = await findAssistantReplyForUserMessage(db, existingUser.id);
    await emit({
      type: "message.created",
      conversationId: input.conversationId,
      userMessageId: existingUser.id,
      assistantMessageId: existingAssistant?.id ?? null,
    });
    if (
      existingAssistant &&
      (existingAssistant.status === "pending" || existingAssistant.status === "streaming")
    ) {
      await emit({
        type: "error",
        assistantMessageId: existingAssistant.id,
        code: "STREAM_ACTIVE",
        message: "This request is still generating in another response.",
        retryable: true,
      });
      await emit({ type: "done", assistantMessageId: existingAssistant.id, status: "failed" });
      return { status: "failed" };
    }
    const status = (existingAssistant?.status ?? "completed") as
      "completed" | "cancelled" | "interrupted" | "failed";
    await emit({ type: "done", assistantMessageId: existingAssistant?.id ?? null, status });
    return { status };
  };

  const assertNoActiveStream = async () => {
    if (await hasActiveStreamingAssistant(db, input.conversationId)) {
      throw new OrchestratorError(
        "STREAM_ACTIVE",
        "Another response is still generating in this conversation.",
        409,
      );
    }
  };

  let userMessage: MessageRow;
  let previousBranch: MessageRow[];
  let history: ProviderMessage[];

  if (input.existingUserMessageId) {
    // Edit/regenerate path: reply to an already-persisted user message.
    // Assistant-level idempotency dedupes regenerate retries.
    if (input.assistantIdempotencyKey) {
      const dup = await findUserMessageByIdempotencyKey(
        db,
        input.conversationId,
        input.assistantIdempotencyKey,
      );
      if (dup && dup.role === "assistant") {
        await emit({
          type: "message.created",
          conversationId: input.conversationId,
          userMessageId: dup.parentMessageId ?? "",
          assistantMessageId: dup.id,
        });
        if (dup.status === "pending" || dup.status === "streaming") {
          await emit({
            type: "error",
            assistantMessageId: dup.id,
            code: "STREAM_ACTIVE",
            message: "This request is still generating in another response.",
            retryable: true,
          });
          await emit({ type: "done", assistantMessageId: dup.id, status: "failed" });
          return { status: "failed" };
        }
        const status = dup.status as "completed" | "cancelled" | "interrupted" | "failed";
        await emit({ type: "done", assistantMessageId: dup.id, status });
        return { status };
      }
    }

    const existing = await getOwnedMessageById(db, input.userId, input.existingUserMessageId);
    if (!existing || existing.conversationId !== input.conversationId || existing.role !== "user") {
      throw new ResourceNotFoundError();
    }
    await assertNoActiveStream();
    userMessage = existing;
    previousBranch = await getMessagePath(db, input.userId, existing.id);
    history = toProviderHistory(previousBranch);
  } else {
    // Idempotency: a repeated key returns the existing turn, no new call.
    const existingUser = await findUserMessageByIdempotencyKey(
      db,
      input.conversationId,
      input.idempotencyKey,
    );
    if (existingUser) {
      return emitExistingTurn(existingUser);
    }

    await assertNoActiveStream();

    previousBranch = await getActiveBranchMessages(db, input.userId, input.conversationId);
    const parentMessage = previousBranch.at(-1) ?? null;

    try {
      userMessage = await createUserMessage(db, input.userId, {
        conversationId: input.conversationId,
        content: input.content,
        parentMessageId: parentMessage?.id ?? null,
        idempotencyKey: input.idempotencyKey,
      });
    } catch (error) {
      // Concurrent duplicate raced the pre-check: the unique index won.
      if (isUniqueViolationError(error)) {
        const raced = await findUserMessageByIdempotencyKey(
          db,
          input.conversationId,
          input.idempotencyKey,
        );
        if (raced) return emitExistingTurn(raced);
      }
      throw error;
    }

    history = [...toProviderHistory(previousBranch), { role: "user", content: input.content }];
  }

  const target: ResolvedTarget | null = await resolveTarget(
    db,
    input.userId,
    input,
    conversation,
    settings,
  );

  const eligibilityOf = (t: ResolvedTarget) =>
    evaluateEligibility(t.definition, t.provider, {
      freeOnly,
      consented: t.consented,
      requiredCapabilities: ["streaming", "text"],
      pricingMaxAgeDays: serverEnv.PRICING_MAX_AGE_DAYS,
    });

  if (!target) {
    await recordUsageLog(db, {
      userId: input.userId,
      conversationId: input.conversationId,
      messageId: userMessage.id,
      requestId: input.requestId,
      providerSlug: null,
      modelKey: null,
      status: "failed",
      errorCategory: "no_eligible_model",
      latencyMs: Date.now() - startedAt,
    });
    await emit({
      type: "error",
      assistantMessageId: null,
      code: "NO_ELIGIBLE_MODEL",
      message: "No eligible model is available for this request.",
      retryable: false,
    });
    await emit({ type: "done", assistantMessageId: null, status: "failed" });
    return { status: "failed" };
  }

  const eligibility = eligibilityOf(target);
  if (!eligibility.eligible) {
    // Issue #21: log the ineligible-target path too (previously no
    // usage evidence was written for a selected-but-ineligible model).
    await recordUsageLog(db, {
      userId: input.userId,
      conversationId: input.conversationId,
      messageId: userMessage.id,
      requestId: input.requestId,
      providerId: target.providerDbId,
      modelId: target.modelDbId,
      providerSlug: target.definition.providerSlug,
      modelKey: target.definition.modelKey,
      status: "failed",
      errorCategory: "model_not_eligible",
      latencyMs: Date.now() - startedAt,
    });
    await emit({
      type: "error",
      assistantMessageId: null,
      code: "MODEL_NOT_ELIGIBLE",
      message: `The selected model is not eligible: ${eligibility.reasons.join(", ")}.`,
      retryable: false,
    });
    await emit({ type: "done", assistantMessageId: null, status: "failed" });
    return { status: "failed" };
  }

  let assistant: MessageRow;
  try {
    assistant = await createAssistantMessage(db, input.userId, {
      conversationId: input.conversationId,
      parentMessageId: userMessage.id,
      providerId: target.providerDbId,
      modelId: target.modelDbId,
      providerSlug: target.definition.providerSlug,
      modelKey: target.definition.modelKey,
      idempotencyKey: input.assistantIdempotencyKey ?? null,
    });
  } catch (error) {
    if (error instanceof ActiveStreamConflictError) {
      // Issue #50: a concurrent turn won the DB one-active-assistant
      // index. Restore the leaf this turn's user message moved (new
      // turns only) so the winner's branch stays active.
      if (!input.existingUserMessageId) {
        await forceSetActiveLeafMessage(
          db,
          input.conversationId,
          previousBranch.at(-1)?.id ?? null,
        ).catch(() => undefined);
      }
      throw new OrchestratorError("STREAM_ACTIVE", error.message, 409);
    }
    throw error;
  }
  let outcome: StreamOutcome;
  let activeTarget: ResolvedTarget = target;
  let estimatedInputTokens = 0;

  // Issue #51: EVERYTHING after assistant creation is inside this
  // try — transition, emits, streaming, fallback — so no error path
  // can leave a pending/streaming orphan without finalize + usage.
  try {
    await transitionAssistantMessage(db, input.userId, assistant.id, "streaming");

    await emit({
      type: "message.created",
      conversationId: input.conversationId,
      userMessageId: userMessage.id,
      assistantMessageId: assistant.id,
    });
    await emit({
      type: "assistant.started",
      assistantMessageId: assistant.id,
      provider: target.definition.providerSlug,
      model: target.definition.modelKey,
    });
    // Limits/context are resolved per attempt (issue #11): a fallback
    // model with a smaller window must receive its own budget.
    // Optional summarization (MN-P05-003): only when the user enabled
    // it in settings; covered messages are replaced by the extractive
    // summary for this request only — history stays stored verbatim.
    let effectiveHistory = history;
    let summaryText: string | null = null;
    if (settings?.summarizationEnabled) {
      const latestSummary = await getLatestSummary(db, input.userId, input.conversationId).catch(
        () => null,
      );
      if (latestSummary?.coversToMessageId) {
        const coverIndex = previousBranch.findIndex(
          (m) => m.id === latestSummary.coversToMessageId,
        );
        if (coverIndex >= 0) {
          const slice = previousBranch.slice(coverIndex + 1);
          effectiveHistory = [
            ...slice
              .filter((m) => m.role === "user" || m.role === "assistant")
              .map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
          ];
          // Append the current user message only when the slice does
          // not already include it (existing-user/edit/regenerate path
          // has it as the path tail) — avoids duplicating the prompt.
          if (!slice.some((m) => m.id === userMessage.id)) {
            effectiveHistory.push({ role: "user", content: input.content });
          }
          summaryText = latestSummary.content;
        }
      }
    }

    const runAttempt = async (attemptTarget: ResolvedTarget, attemptAssistant: MessageRow) => {
      const limits = resolveContextLimits({
        modelContextWindow: attemptTarget.definition.contextWindow,
        modelMaxOutputTokens: attemptTarget.definition.maxOutputTokens,
        // Issue #22: env defaults apply when settings leave these unset.
        userContextLimit: settings?.contextTokenLimit ?? serverEnv.DEFAULT_CONTEXT_TOKEN_LIMIT,
        userMaxOutputTokens: settings?.maxOutputTokens ?? serverEnv.DEFAULT_MAX_OUTPUT_TOKENS,
        safetyMarginTokens: serverEnv.CONTEXT_SAFETY_TOKENS,
      });
      const built = buildContext({
        systemPrompt: conversation.systemPrompt ?? settings?.systemPrompt ?? null,
        summary: summaryText,
        history: effectiveHistory,
        contextLimit: limits.contextLimit,
        maxOutputTokens: limits.maxOutputTokens,
        safetyMarginTokens: limits.safetyMarginTokens,
      });
      estimatedInputTokens = built.estimatedInputTokens;
      if (built.truncated) {
        await emit({
          type: "context.truncated",
          assistantMessageId: attemptAssistant.id,
          droppedMessageCount: built.droppedMessageCount,
        });
      }

      let lastPersistedLength = 0;
      let lastPersistAt = Date.now();
      let yieldedLength = 0;

      const result = await consumeProviderStream({
        adapter: await createAdapterFor(db, attemptTarget),
        request: {
          modelKey: attemptTarget.definition.modelKey,
          messages: built.messages,
          maxOutputTokens: limits.maxOutputTokens,
        },
        signal,
        idleTimeoutMs: serverEnv.PROVIDER_IDLE_TIMEOUT_MS,
        onPartial: async (contentSoFar) => {
          const delta = contentSoFar.slice(yieldedLength);
          yieldedLength = contentSoFar.length;
          if (delta) {
            await emit({ type: "delta", assistantMessageId: attemptAssistant.id, text: delta });
          }
          const now = Date.now();
          // Issue #22: STREAM_PERSIST_INTERVAL_MS (was hard-coded 1000).
          if (
            contentSoFar.length - lastPersistedLength >= 400 ||
            now - lastPersistAt >= serverEnv.STREAM_PERSIST_INTERVAL_MS
          ) {
            lastPersistedLength = contentSoFar.length;
            lastPersistAt = now;
            await updateAssistantContent(db, input.userId, attemptAssistant.id, contentSoFar).catch(
              () => undefined,
            );
          }
        },
      });
      return result;
    };

    const firstAttemptStartedAt = Date.now();
    outcome = await runAttempt(activeTarget, assistant);

    // Bounded pre-stream fallback only (MN-P04-007; issue #28: the
    // shared retry policy decides, including the retryable flag so
    // non-retryable failures like content_policy never fall back):
    // no delta emitted, retryable failure, user-enabled fallback,
    // different provider, consented + eligible. Never used to
    // bypass quotas: rate-limit / quota error codes are excluded
    // by the policy.
    const fallbackAllowed =
      fallbackEnabled &&
      decideAutomaticRetry({
        status: outcome.status,
        emittedDelta: outcome.emittedDelta,
        errorCode: outcome.error?.code ?? null,
        retryable: outcome.error?.retryable ?? false,
        automaticAttempts: 0,
      });

    if (fallbackAllowed) {
      await transitionAssistantMessage(db, input.userId, assistant.id, "failed").catch(
        () => undefined,
      );

      const fallbackTarget = await findFallbackTarget(
        db,
        input.userId,
        settings,
        activeTarget.definition.providerSlug,
      );
      if (fallbackTarget) {
        // Issue #21: log the failed first attempt before it is
        // superseded (previously only the final attempt was logged).
        // If no fallback target exists, the final log below covers
        // this attempt as the outcome.
        await recordUsageLog(db, {
          userId: input.userId,
          conversationId: input.conversationId,
          messageId: assistant.id,
          requestId: input.requestId,
          providerId: activeTarget.providerDbId,
          modelId: activeTarget.modelDbId,
          providerSlug: activeTarget.definition.providerSlug,
          modelKey: activeTarget.definition.modelKey,
          status: outcome.status === "completed" ? "success" : outcome.status,
          errorCategory: outcome.error?.code ?? null,
          inputTokensReported: outcome.usage.inputTokensReported,
          outputTokensReported: outcome.usage.outputTokensReported,
          inputTokensEstimated:
            outcome.usage.inputTokensReported === null ? estimatedInputTokens : null,
          outputTokensEstimated:
            outcome.usage.outputTokensReported === null ? estimateTokens(outcome.content) : null,
          latencyMs: Date.now() - firstAttemptStartedAt,
        });
        activeTarget = fallbackTarget;
        assistant = await createAssistantMessage(db, input.userId, {
          conversationId: input.conversationId,
          parentMessageId: userMessage.id,
          providerId: activeTarget.providerDbId,
          modelId: activeTarget.modelDbId,
          providerSlug: activeTarget.definition.providerSlug,
          modelKey: activeTarget.definition.modelKey,
        });
        await transitionAssistantMessage(db, input.userId, assistant.id, "streaming");
        await emit({
          type: "message.created",
          conversationId: input.conversationId,
          userMessageId: userMessage.id,
          assistantMessageId: assistant.id,
        });
        await emit({
          type: "assistant.started",
          assistantMessageId: assistant.id,
          provider: activeTarget.definition.providerSlug,
          model: activeTarget.definition.modelKey,
        });
        outcome = await runAttempt(activeTarget, assistant);
      }
    }
  } catch (error) {
    if (error instanceof ContextTooLargeError) {
      await transitionAssistantMessage(db, input.userId, assistant.id, "failed").catch(
        () => undefined,
      );
      // Issue #21: context-too-large wrote no usage evidence before.
      await recordUsageLog(db, {
        userId: input.userId,
        conversationId: input.conversationId,
        messageId: assistant.id,
        requestId: input.requestId,
        providerId: activeTarget.providerDbId,
        modelId: activeTarget.modelDbId,
        providerSlug: activeTarget.definition.providerSlug,
        modelKey: activeTarget.definition.modelKey,
        status: "failed",
        errorCategory: "context_too_large",
        latencyMs: Date.now() - startedAt,
      });
      await emit({
        type: "error",
        assistantMessageId: assistant.id,
        code: "CONTEXT_TOO_LARGE",
        message: error.message,
        retryable: false,
      });
      await emit({ type: "done", assistantMessageId: assistant.id, status: "failed" });
      return { status: "failed" };
    }
    if (error instanceof OrchestratorError) {
      await transitionAssistantMessage(db, input.userId, assistant.id, "failed").catch(
        () => undefined,
      );
      await recordUsageLog(db, {
        userId: input.userId,
        conversationId: input.conversationId,
        messageId: assistant.id,
        requestId: input.requestId,
        providerId: activeTarget.providerDbId,
        modelId: activeTarget.modelDbId,
        providerSlug: activeTarget.definition.providerSlug,
        modelKey: activeTarget.definition.modelKey,
        status: "failed",
        errorCategory: error.code,
        latencyMs: Date.now() - startedAt,
      });
      await emit({
        type: "error",
        assistantMessageId: assistant.id,
        code: error.code,
        message: error.message,
        retryable: false,
      });
      await emit({ type: "done", assistantMessageId: assistant.id, status: "failed" });
      return { status: "failed" };
    }
    // Issue #51: generic errors also finalize + log usage instead of
    // rethrowing and orphaning the assistant in pending/streaming.
    console.error("Chat turn failed", error instanceof Error ? error.name : "unknown");
    await transitionAssistantMessage(db, input.userId, assistant.id, "failed").catch(
      () => undefined,
    );
    await recordUsageLog(db, {
      userId: input.userId,
      conversationId: input.conversationId,
      messageId: assistant.id,
      requestId: input.requestId,
      providerId: activeTarget.providerDbId,
      modelId: activeTarget.modelDbId,
      providerSlug: activeTarget.definition.providerSlug,
      modelKey: activeTarget.definition.modelKey,
      status: "failed",
      errorCategory: "internal_error",
      latencyMs: Date.now() - startedAt,
    }).catch(() => undefined);
    await Promise.resolve(
      emit({
        type: "error",
        assistantMessageId: assistant.id,
        code: "INTERNAL_ERROR",
        message: "Something went wrong while generating the response.",
        retryable: true,
      }),
    ).catch(() => undefined);
    await Promise.resolve(
      emit({ type: "done", assistantMessageId: assistant.id, status: "failed" }),
    ).catch(() => undefined);
    return { status: "failed" };
  }

  let finalStatus = outcome.status;
  const estimatedOutputTokens = estimateTokens(outcome.content);

  // Finalize through the token-aware primitive: persists content,
  // reported/estimated token fields and error info on the message row
  // AND advances the conversation's active leaf to this reply, so the
  // next turn's context includes it (issue #6).
  let finalizeFailed = false;
  await finalizeAssistantMessage(db, input.userId, assistant.id, {
    status: finalStatus,
    content: outcome.content,
    inputTokensReported: outcome.usage.inputTokensReported,
    outputTokensReported: outcome.usage.outputTokensReported,
    inputTokensEstimated: outcome.usage.inputTokensReported === null ? estimatedInputTokens : null,
    outputTokensEstimated:
      outcome.usage.outputTokensReported === null ? estimatedOutputTokens : null,
    errorCategory: outcome.error?.code ?? null,
    errorMessage: outcome.error?.message ?? null,
  }).catch(async (error: unknown) => {
    // Issue #25: if the row was concurrently terminated (e.g. the
    // stale reconciler marked it interrupted), adopt the DB's terminal
    // status for the usage log + done event instead of emitting our
    // guessed outcome. Any other finalize failure must surface.
    const row = await getOwnedMessageById(db, input.userId, assistant.id).catch(() => null);
    if (
      row &&
      (row.status === "completed" ||
        row.status === "interrupted" ||
        row.status === "failed" ||
        row.status === "cancelled")
    ) {
      finalStatus = row.status;
      return;
    }
    // Issue #51: a finalize failure must not skip the usage log or
    // leave the row streaming — mark failed best-effort, then fall
    // through to usage + error/done events below.
    console.error("Assistant finalize failed", error instanceof Error ? error.name : "unknown");
    finalizeFailed = true;
    finalStatus = "failed";
    await transitionAssistantMessage(db, input.userId, assistant.id, "failed").catch(
      () => undefined,
    );
  });

  await recordUsageLog(db, {
    userId: input.userId,
    conversationId: input.conversationId,
    messageId: assistant.id,
    requestId: input.requestId,
    providerId: activeTarget.providerDbId,
    modelId: activeTarget.modelDbId,
    providerSlug: activeTarget.definition.providerSlug,
    modelKey: activeTarget.definition.modelKey,
    status: finalStatus === "completed" ? "success" : finalStatus,
    errorCategory: outcome.error?.code ?? null,
    inputTokensReported: outcome.usage.inputTokensReported,
    outputTokensReported: outcome.usage.outputTokensReported,
    inputTokensEstimated: outcome.usage.inputTokensReported === null ? estimatedInputTokens : null,
    outputTokensEstimated:
      outcome.usage.outputTokensReported === null ? estimatedOutputTokens : null,
    latencyMs: Date.now() - startedAt,
  });

  // Issue #75: no-report providers (mock) always have null reported/
  // adapter-estimated fields; orchestrator estimates fill the event,
  // so the gate must include them or usage is never emitted.
  // Estimates are always computed numbers, so a usage event is
  // always emittable (reported fields stay null when unreported).
  await emit({
    type: "usage",
    assistantMessageId: assistant.id,
    usage: {
      ...outcome.usage,
      inputTokensEstimated: outcome.usage.inputTokensEstimated ?? estimatedInputTokens,
      outputTokensEstimated: outcome.usage.outputTokensEstimated ?? estimatedOutputTokens,
    },
  });

  if (finalizeFailed) {
    await emit({
      type: "error",
      assistantMessageId: assistant.id,
      code: "INTERNAL_ERROR",
      message: "Something went wrong while saving the response.",
      retryable: true,
    });
  } else if (finalStatus !== "completed" && outcome.error) {
    await emit({
      type: "error",
      assistantMessageId: assistant.id,
      code: outcome.error.code,
      message: outcome.error.message,
      retryable: outcome.error.retryable,
    });
  }

  await emit({ type: "done", assistantMessageId: assistant.id, status: finalStatus });
  return { status: finalStatus };
}
