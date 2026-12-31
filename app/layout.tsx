import "./globals.css";

export const metadata = { title: "BriefReady", description: "Review client requests and clarify scope." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
