import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: { default: "EduPulse — Intelligent Learning Ecosystem", template: "%s · EduPulse" },
  description:
    "EduPulse — премиальная образовательная платформа нового поколения: посещаемость, геймификация XP, портфолио, аналитика, Telegram-бот и AI-помощник.",
  applicationName: "EduPulse",
  robots: { index: true, follow: true },
  icons: {
    icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='18' fill='%23080A10'/%3E%3Cpath d='M48 18A21 21 0 1 0 51.5 39' fill='none' stroke='%238875FF' stroke-width='4.2' stroke-linecap='round'/%3E%3Cpath d='M32 19L42.5 32L32 45L21.5 32Z' fill='%2365DDF2' fill-opacity='0.22' stroke='%23F4F5FC' stroke-width='3.2' stroke-linejoin='round'/%3E%3Ccircle cx='50' cy='28' r='4.2' fill='%2365DDF2'/%3E%3C/svg%3E",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#080A10" },
    { media: "(prefers-color-scheme: light)", color: "#F6F8FC" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const themeScript = `(function(){try{document.documentElement.dataset.concept='obsidian';var t=localStorage.getItem('edupulse-theme');document.documentElement.dataset.theme=(t==='light'?'light':'dark');}catch(e){document.documentElement.dataset.theme='dark';document.documentElement.dataset.concept='obsidian';}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="ru"
      data-theme="dark"
      suppressHydrationWarning
      style={
        {
          "--font-sans": '"Manrope", "Inter", "Segoe UI", system-ui, -apple-system, sans-serif',
          "--font-display": '"Unbounded", "Manrope", system-ui, sans-serif',
          "--font-mono": '"JetBrains Mono", ui-monospace, monospace',
        } as React.CSSProperties
      }
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600&family=Manrope:wght@400;500;600;700&family=Unbounded:wght@500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
