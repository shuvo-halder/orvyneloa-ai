"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { clearBrowserMockData } from "@/lib/chat/clear-browser-data";

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function onClick() {
    setPending(true);
    // Issue #30: signing out clears this browser's mock/dev-preview
    // data so stale mock chats never leak into the next session.
    clearBrowserMockData();
    await authClient.signOut();
    setPending(false);
    router.push("/login");
    router.refresh();
  }

  return (
    <Button type="button" variant="outline" onClick={onClick} disabled={pending}>
      {pending ? "Signing out…" : "Sign out"}
    </Button>
  );
}
