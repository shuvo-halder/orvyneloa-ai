import { describe, expect, it } from "vitest";

import {
  assertMessageStatusTransition,
  canTransitionMessageStatus,
  isTerminalMessageStatus,
  isUniqueViolationError,
  mapMessagePathRow,
  serializeMessage,
} from "@/lib/db/repositories/messages";
import { createUserMessageSchema, listMessagesQuerySchema } from "@/lib/validation/messages";

const UUID = "11111111-2222-4333-8444-555555555555";

describe("message lifecycle transitions", () => {
  it("allows the streaming lifecycle and rejects terminal exits", () => {
    expect(canTransitionMessageStatus("pending", "streaming")).toBe(true);
    expect(canTransitionMessageStatus("streaming", "completed")).toBe(true);
    expect(canTransitionMessageStatus("streaming", "interrupted")).toBe(true);
    expect(canTransitionMessageStatus("completed", "streaming")).toBe(false);
    expect(canTransitionMessageStatus("cancelled", "completed")).toBe(false);
    expect(canTransitionMessageStatus("pending", "completed")).toBe(false);
  });

  it("throws a clear error on invalid transitions", () => {
    expect(() => assertMessageStatusTransition("completed", "failed")).toThrow(
      /Invalid message status transition/,
    );
  });
});

describe("message validation schemas", () => {
  it("accepts a valid user message and rejects empty/oversized content", () => {
    expect(createUserMessageSchema.parse({ content: " hello " }).content).toBe("hello");
    expect(() => createUserMessageSchema.parse({ content: "   " })).toThrow();
    expect(() => createUserMessageSchema.parse({ content: "x".repeat(32_001) })).toThrow();
    expect(() =>
      createUserMessageSchema.parse({ content: "hi", idempotencyKey: "short" }),
    ).toThrow();
  });

  it("defaults message listing to the active branch", () => {
    expect(listMessagesQuerySchema.parse({}).branch).toBe("active");
    expect(listMessagesQuerySchema.parse({ branch: "all" }).branch).toBe("all");
  });
});

describe("isTerminalMessageStatus (issue #25)", () => {
  it("classifies terminal vs active statuses", () => {
    expect(isTerminalMessageStatus("completed")).toBe(true);
    expect(isTerminalMessageStatus("interrupted")).toBe(true);
    expect(isTerminalMessageStatus("failed")).toBe(true);
    expect(isTerminalMessageStatus("cancelled")).toBe(true);
    expect(isTerminalMessageStatus("pending")).toBe(false);
    expect(isTerminalMessageStatus("streaming")).toBe(false);
  });
});

describe("isUniqueViolationError (issue #36)", () => {
  it("detects SQLSTATE 23505 and duplicate-key messages only", () => {
    expect(isUniqueViolationError({ code: "23505" })).toBe(true);
    expect(
      isUniqueViolationError(new Error("duplicate key value violates unique constraint")),
    ).toBe(true);
    expect(isUniqueViolationError(new Error("connection refused"))).toBe(false);
    expect(isUniqueViolationError(null)).toBe(false);
    expect(isUniqueViolationError("23505")).toBe(false);
  });
});

describe("serializeMessage", () => {
  it("omits the search vector and serializes dates", () => {
    const serialized = serializeMessage({
      id: UUID,
      conversationId: UUID,
      parentMessageId: null,
      role: "user",
      content: "hello",
      status: "completed",
      providerId: null,
      modelId: null,
      providerSlug: null,
      modelKey: null,
      inputTokensReported: null,
      outputTokensReported: null,
      inputTokensEstimated: null,
      outputTokensEstimated: null,
      idempotencyKey: "key-123456",
      errorCategory: null,
      errorMessage: null,
      searchVector: "'hello':1",
      completedAt: new Date("2026-12-10T00:00:00.000Z"),
      createdAt: new Date("2026-12-10T00:00:00.000Z"),
      updatedAt: new Date("2026-12-10T00:00:00.000Z"),
    });

    expect(serialized.content).toBe("hello");
    expect(serialized.completedAt).toBe("2026-12-10T00:00:00.000Z");
    expect("searchVector" in serialized).toBe(false);
    expect("idempotencyKey" in serialized).toBe(false);
  });
});

describe("one-active-assistant enforcement (issue #50)", () => {
  it("recognizes the partial unique index violation by constraint name", async () => {
    const { isActiveStreamUniqueViolation, ActiveStreamConflictError } =
      await import("@/lib/db/repositories/messages");
    expect(
      isActiveStreamUniqueViolation({
        code: "23505",
        constraint: "messages_one_active_assistant_per_conversation",
      }),
    ).toBe(true);
    expect(
      isActiveStreamUniqueViolation({
        code: "23505",
        cause: new Error(
          'duplicate key value violates unique constraint "messages_one_active_assistant_per_conversation"',
        ),
      }),
    ).toBe(true);
    // Idempotency-key violations must NOT be misread as stream conflicts.
    expect(
      isActiveStreamUniqueViolation({
        code: "23505",
        constraint: "messages_conversation_idempotency_unique",
      }),
    ).toBe(false);
    expect(new ActiveStreamConflictError().name).toBe("ActiveStreamConflictError");
  });
});

describe("stale active-assistant reconciliation (issue #51)", () => {
  it("maps stale streaming to interrupted and stale pending to failed", async () => {
    const { staleReconcileTargetStatus } = await import("@/lib/db/repositories/messages");
    expect(staleReconcileTargetStatus("streaming")).toBe("interrupted");
    expect(staleReconcileTargetStatus("pending")).toBe("failed");
    expect(staleReconcileTargetStatus("completed")).toBeNull();
  });
});

describe("mapMessagePathRow (issue #64)", () => {
  it("maps raw CTE rows to MessageRow with Date objects", () => {
    const row = mapMessagePathRow({
      id: UUID,
      conversationId: UUID,
      parentMessageId: null,
      role: "user",
      content: "hi",
      status: "completed",
      createdAt: "2026-12-23T00:00:00.000Z",
      updatedAt: "2026-12-23T00:00:00.000Z",
      completedAt: null,
    });
    expect(row.content).toBe("hi");
    expect(row.createdAt).toBeInstanceOf(Date);
    expect(row.completedAt).toBeNull();
    expect(row.providerId).toBeNull();
  });
});
