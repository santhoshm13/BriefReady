import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BriefReady — Scope Verification & Client Clarification Workspace",
  description:
    "Convert unstructured client correspondence into line-verified scope baselines, deterministic audit logs, editable briefs, and prioritized clarification queues.",
};

export const viewport: Viewport = {
  themeColor: "#050608",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-dvh bg-[#050608] font-sans text-[#F5F7FA] antialiased">
        <a href="#main-workspace" className="br-skip-link">
          Skip to workspace
        </a>
        {children}
      </body>
    </html>
  );
}
