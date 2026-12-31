import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BriefReady — Project briefs for freelancers",
  description:
    "Turn client messages, documents, images and voice notes into clear project briefs and follow-up questions.",
};

export const viewport: Viewport = {
  themeColor: "#060606",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-dvh bg-[#060606] font-sans text-[#faf9f5] antialiased">
        <a href="#main-workspace" className="br-skip-link">
          Skip to workspace
        </a>
        {children}
      </body>
    </html>
  );
}
