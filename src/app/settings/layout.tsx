import Link from "next/link";

import { requireSessionUser } from "@/lib/auth/guards";

const NAV = [
  { href: "/admin", label: "Admin" },
  { href: "/settings/general", label: "General" },
  { href: "/settings/providers", label: "Providers" },
  { href: "/admin/providers", label: "API keys" },
  { href: "/settings/models", label: "Models" },
  { href: "/settings/usage", label: "Usage" },
  { href: "/settings/data", label: "Data & privacy" },
] as const;

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  // Server-side authoritative check (ADR-008, issue #13).
  await requireSessionUser();

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:flex-row">
      <nav aria-label="Settings" className="shrink-0 md:w-48">
        <Link href="/" className="text-sm text-primary underline-offset-4 hover:underline">
          ← Back to chat
        </Link>
        <ul className="mt-4 flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
          {NAV.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="block whitespace-nowrap rounded-md px-3 py-2 text-sm hover:bg-accent"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
