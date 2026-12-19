"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Menu, Monitor, Moon, PanelLeft, Sun, X } from "lucide-react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { ModelSelector } from "@/components/chat/model-selector";
import { Sidebar } from "@/components/sidebar/sidebar";
import { createMockConversation } from "@/lib/chat/mock-store";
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

  // Issue #30: persist through the settings API so the header toggle
  // and General settings share one server-side value (previously the
  // header wrote only localStorage and General overwrote it).
  async function handleToggle() {
    const value = next[theme];
    setTheme(value);
    try {
      await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: value }),
      });
    } catch {
      // Local choice still applies on this device.
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleToggle()}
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
        setMobileOpen(false);
        void (async () => {
          try {
            const response = await fetch("/api/conversations", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({}),
            });
            if (!response.ok) throw new Error("create failed");
            const created = (await response.json()) as { id: string };
            router.push(`/c/${created.id}`);
            return;
          } catch {
            // Dev-preview fallback: local mock conversation.
          }
          let newId = "";
          update((current) => {
            const { state: next, conversation } = createMockConversation(current);
            newId = conversation.id;
            return next;
          });
          if (newId) router.push(`/c/${newId}`);
        })();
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

          <ModelSelector />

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
