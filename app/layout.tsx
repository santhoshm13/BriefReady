import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BriefReady — Client project briefs",
  description:
    "Turn client messages into project briefs, clarify open questions and agree on scope before quoting.",
};

export const viewport: Viewport = {
  themeColor: "#F5EBE0",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-[#F5EBE0] font-sans text-[#2C221B] antialiased">
        <a href="#main-content" className="br-skip-link">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
