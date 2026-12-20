import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Providers } from "@/components/shared/Providers";
import "./globals.css";

const plusJakarta = localFont({
  src: "./fonts/PlusJakartaSans-Variable.woff2",
  weight: "200 800",
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "./fonts/JetBrainsMono-Variable.woff2",
  weight: "100 800",
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F8FAFC" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0D12" },
  ],
};

export const metadata: Metadata = {
  title: {
    default: "HireLens ATS — AI Resume Analyzer & Bulk Shortlisting Platform",
    template: "%s | HireLens ATS",
  },
  description:
    "Screen 50+ resumes in seconds with hybrid AI + pgvector semantic matching. Dual-mode B2B SaaS ATS platform for recruiters and candidates.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
