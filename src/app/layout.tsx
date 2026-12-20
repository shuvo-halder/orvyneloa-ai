import type { Metadata } from "next";
import type { ReactNode } from "react";

import { ThemeProvider } from "@/lib/theme/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Orvyneloa",
  description: "All your AI models. One workspace.",
};

/**
 * Pre-hydration theme bootstrap (issue #38): applies the persisted
 * theme before first paint so dark-mode users never see a light
 * flash. Mirrors lib/theme/theme-provider storage semantics.
 */
const themeBootstrapScript = `(function(){try{var t=localStorage.getItem("orvyneloa-theme");var d=t==="dark"||((t==="system"||!t)&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);document.documentElement.style.colorScheme=d?"dark":"light";}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
      </head>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
