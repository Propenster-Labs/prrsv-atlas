import type { Metadata } from "next";
import { ThemeProvider } from "@/components/ThemeProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "PRRSV Atlas — Where PRRS lives in the U.S.",
  description:
    "Interactive U.S. atlas of real NCBI GenBank PRRSV-2 ORF5 sequences (2000–present), classified by Nextclade and PRRS-Loom.",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('prrsv-atlas-theme');if(t==='dark'){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
