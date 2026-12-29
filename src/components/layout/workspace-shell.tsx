"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Menu, Monitor, Moon, PanelLeft, Sun, X } from "lucide-react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { ModelSelector } from "@/components/chat/model-selector";
import { CONVERSATION_CREATED_EVENT, Sidebar } from "@/components/sidebar/sidebar";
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
  // Issue #65: sequence PATCHes so rapid clicks cannot settle the
  // server on a stale value; roll back on HTTP/network failure.
  const toggleSeqRef = useRef(0);
  const toggleChainRef = useRef<Promise<void>>(Promise.resolve());

  function handleToggle() {
    const previous = theme;
    const value = next[theme];
    const seq = ++toggleSeqRef.current;
    setTheme(value);
    toggleChainRef.current = toggleChainRef.current.then(async () => {
      try {
        const response = await fetch("/api/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ theme: value }),
        });
        if (!response.ok) throw new Error(`theme PATCH ${response.status}`);
      } catch {
        // Roll back only if no newer toggle superseded this one.
        if (toggleSeqRef.current === seq) setTheme(previous);
      }
    });
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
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

function ShellInner({ children, activeConversationId, headerTitle }: WorkspaceShellProps) {
  const router = useRouter();
  const { update } = useMockStore();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  // Issue #82: mount ONE Sidebar instance — desktop aside only on
  // md+ viewports (mobile uses the drawer), so there is no dual
  // fetch/state from a CSS-hidden second instance.
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 768px)");
    const apply = () => setIsDesktop(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  // Issue #38: drawer focus management — remember the opener,
  // trap Tab inside the drawer while open, restore on close.
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const drawerReturnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    drawerReturnFocusRef.current = document.activeElement as HTMLElement | null;
    const drawer = drawerRef.current;
    const focusable = () =>
      drawer
        ? Array.from(
            drawer.querySelectorAll<HTMLElement>(
              'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((el) => el.offsetParent !== null || el === document.activeElement)
        : [];

    const timer = window.setTimeout(() => {
      (focusable()[0] ?? drawer)?.focus();
    }, 0);

    function onKeyDownTrap(event: KeyboardEvent) {
      if (event.key !== "Tab") return;
      const items = focusable();
      if (items.length === 0) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDownTrap, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", onKeyDownTrap, true);
      drawerReturnFocusRef.current?.focus?.();
    };
  }, [mobileOpen]);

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
        // Issue #38: with the desktop sidebar collapsed there is no
        // search input — expand first, then focus.
        if (window.innerWidth < 768) {
          setMobileOpen(true);
          window.setTimeout(focusConversationSearch, 0);
        } else {
          setCollapsed(false);
          window.setTimeout(focusConversationSearch, 0);
        }
        return;
      }

      if (isMod && event.shiftKey && event.key.toLowerCase() === "o") {
        // Issue #82: deliberate chord works while typing too
        // (like Ctrl+K); the composer is the common context.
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
            window.dispatchEvent(new CustomEvent(CONVERSATION_CREATED_EVENT, { detail: created }));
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
        // Issue #38: only close the drawer when focus is inside it
        // or nothing else handles Escape first — conversation menus
        // (sidebar) handle their own Escape via bubbling stop.
        if (mobileOpen) {
          setMobileOpen(false);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router, update, mobileOpen]);

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      {/* Desktop sidebar (single instance, issue #82) */}
      {isDesktop ? (
        <aside
          aria-label="Sidebar"
          className={cn("shrink-0 border-r border-border bg-card", collapsed ? "w-16" : "w-64")}
        >
          <Sidebar activeConversationId={activeConversationId} collapsed={collapsed} />
        </aside>
      ) : null}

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
            <div ref={drawerRef} tabIndex={-1} className="h-[calc(100%-3.5rem)] outline-none">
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
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-3 sm:px-4">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open conversations"
            className="flex size-10 shrink-0 items-center justify-center rounded-md hover:bg-accent md:hidden"
          >
            <Menu aria-hidden className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            className="hidden size-10 shrink-0 items-center justify-center rounded-md hover:bg-accent md:flex"
          >
            <PanelLeft aria-hidden className="size-5" />
          </button>

          <h1 className="min-w-0 flex-1 truncate text-sm font-medium">
            {headerTitle ?? "Orvyneloa"}
          </h1>

          <span className="flex shrink-0 items-center gap-2">
            <ModelSelector />
            <Link
              href="/admin"
              className="inline-flex h-10 items-center rounded-md px-3 text-sm font-medium hover:bg-accent"
            >
              Admin
            </Link>
            <ThemeToggleButton />
            <SignOutButton />
          </span>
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
