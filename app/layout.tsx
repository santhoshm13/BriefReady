import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BriefReady — Client project briefs",
  description:
    "Turn client messages into project briefs, clarify open questions and agree on scope before quoting.",
};

export const viewport: Viewport = {
  themeColor: "#fffcfa",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh br-canvas font-sans text-[#291913] antialiased">
        <a href="#main-content" className="br-skip-link">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
