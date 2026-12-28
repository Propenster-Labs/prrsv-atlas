import type { Metadata } from "next";
import Script from "next/script";
import { ThemeProvider } from "@/components/ThemeProvider";
import "./globals.css";

const GA_MEASUREMENT_ID = "G-7S5M73ZD3Z";

export const metadata: Metadata = {
  title: "PRRSV Atlas — Where PRRS lives in the U.S. | Propenster Labs",
  description:
    "Interactive U.S. atlas of public NCBI GenBank PRRSV-2 ORF5 sequences (2000–present), classified by Nextclade and PRRS-Loom.",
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
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_MEASUREMENT_ID}');`}
        </Script>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
