"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Menu, Monitor, Moon, PanelLeft, Sun, X } from "lucide-react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { Sidebar } from "@/components/sidebar/sidebar";
import { MOCK_MODELS, createMockConversation } from "@/lib/chat/mock-store";
import { MockStoreProvider, useMockStore } from "@/lib/chat/use-mock-store";
import { useTheme, type ThemePreference } from "@/lib/theme/theme-provider";
import { cn } from "@/lib/utils";

function ThemeToggleButton() {
  const { theme, setTheme } = useTheme();
  const next: Record<ThemePreference, ThemePreference> = {
    system: "light",
    light: "dark",
    dark: "system",
  };
  const Icon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  const label =
    theme === "system"
      ? "Theme: system. Switch to light."
      : theme === "light"
        ? "Theme: light. Switch to dark."
        : "Theme: dark. Switch to system.";

  return (
    <button
      type="button"
      onClick={() => setTheme(next[theme])}
      aria-label={label}
      title={label}
      className="flex size-10 items-center justify-center rounded-md hover:bg-accent"
    >
      <Icon aria-hidden className="size-5" />
    </button>
  );
}

interface WorkspaceShellProps {
  children: ReactNode;
  activeConversationId?: string | null;
  headerTitle?: string;
}

function focusConversationSearch() {
  const inputs = Array.from(
    document.querySelectorAll<HTMLInputElement>("[data-conversation-search]"),
  );
  const visible = inputs.find((input) => input.offsetParent !== null) ?? inputs[0];
  visible?.focus();
  visible?.select();
}

function isTypingTarget(event: KeyboardEvent): boolean {
  const target = event.target as HTMLElement | null;
  if (!target) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable
  );
}

function ShellInner({ children, activeConversationId, headerTitle }: WorkspaceShellProps) {
  const router = useRouter();
  const { update } = useMockStore();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [modelId, setModelId] = useState<string>("mock-fast");

  useEffect(() => {
    if (mobileOpen) {
      const t = window.setTimeout(focusConversationSearch, 0);
      return () => window.clearTimeout(t);
    }
  }, [mobileOpen]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const isMod = event.ctrlKey || event.metaKey;

      if (isMod && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (window.innerWidth < 768) {
          setMobileOpen(true);
          window.setTimeout(focusConversationSearch, 0);
        } else {
          focusConversationSearch();
        }
        return;
      }

      if (isMod && event.shiftKey && event.key.toLowerCase() === "o") {
        if (isTypingTarget(event)) return;
        event.preventDefault();
        let newId = "";
        update((current) => {
          const { state: next, conversation } = createMockConversation(current);
          newId = conversation.id;
          return next;
        });
        setMobileOpen(false);
        queueMicrotask(() => {
          if (newId) router.push(`/c/${newId}`);
        });
        return;
      }

      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router, update]);

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside
        aria-label="Sidebar"
        className={cn(
          "hidden shrink-0 border-r border-border bg-card md:block",
          collapsed ? "w-16" : "w-72",
        )}
      >
        <Sidebar activeConversationId={activeConversationId} collapsed={collapsed} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Conversations"
        >
          <button
            type="button"
            aria-label="Close conversations"
            className="absolute inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-border bg-card shadow-lg">
            <div className="flex items-center justify-between p-2">
              <span className="px-2 text-sm font-medium">Conversations</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close conversations"
                className="flex size-10 items-center justify-center rounded-md hover:bg-accent"
              >
                <X aria-hidden className="size-5" />
              </button>
            </div>
            <div className="h-[calc(100%-3.5rem)]">
              <Sidebar
                activeConversationId={activeConversationId}
                searchInputId="conversation-search-mobile"
                onNavigate={() => setMobileOpen(false)}
              />
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-3 sm:px-4">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open conversations"
            className="flex size-10 items-center justify-center rounded-md hover:bg-accent md:hidden"
          >
            <Menu aria-hidden className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            className="hidden size-10 items-center justify-center rounded-md hover:bg-accent md:flex"
          >
            <PanelLeft aria-hidden className="size-5" />
          </button>

          <h1 className="min-w-0 flex-1 truncate text-sm font-medium">
            {headerTitle ?? "ModelNest"}
          </h1>

          <label className="sr-only" htmlFor="model-selector">
            Model
          </label>
          <select
            id="model-selector"
            value={modelId}
            onChange={(event) => setModelId(event.target.value)}
            className="h-10 max-w-44 truncate rounded-md border border-input bg-background px-2 text-sm sm:max-w-none"
          >
            {MOCK_MODELS.map((model) => (
              <option key={model.id} value={model.id}>
                {model.label}
              </option>
            ))}
          </select>

          <ThemeToggleButton />
          <SignOutButton />
        </header>

        <main className="min-h-0 flex-1">{children}</main>
      </div>
    </div>
  );
}

export function WorkspaceShell(props: WorkspaceShellProps) {
  return (
    <MockStoreProvider>
      <ShellInner {...props} />
    </MockStoreProvider>
  );
}
