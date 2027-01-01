import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "BriefReady — Client project briefs",
  description:
    "Turn client messages into project briefs, clarify open questions and agree on scope before quoting.",
};

export const viewport: Viewport = {
  themeColor: "#fffcfa",
  colorScheme: "light dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const themeScript = `(function(){try{var t=localStorage.getItem("briefready.theme.v1");if(t==="dark"){document.documentElement.dataset.theme="dark";document.documentElement.style.colorScheme="dark";}var q=new URLSearchParams(location.search);var p=location.pathname==="/";var seen=sessionStorage.getItem("briefready.intro.seen")==="1";var rm=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;if(p&&!q.has("tab")&&!seen&&!rm){document.documentElement.dataset.intro="pending";setTimeout(function(){delete document.documentElement.dataset.intro;},4500);}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh br-canvas font-sans text-[#291913] antialiased">
        <ThemeProvider>
          <a href="#main-content" className="br-skip-link">
            Skip to content
          </a>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
