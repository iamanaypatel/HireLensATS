import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/shared/Navbar";
import { GuestAnalyzerClient } from "@/components/guest/GuestAnalyzerClient";

export const metadata: Metadata = {
  title: "Try 2 Free Resume Scans (No Login)",
  description:
    "Test HireLens ATS immediately with 2 free in-memory resume scans — no login required, files are never stored.",
};

export default function TryGuestPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>
      <Navbar />

      <main
        id="main-content"
        className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 sm:py-12"
      >
        <GuestAnalyzerClient />
      </main>

      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-4xl flex-col items-start justify-between gap-2 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:px-6">
          <p>Guest files are processed in memory and discarded immediately after scoring.</p>
          <div className="flex items-center gap-4">
            <Link href="/login" className="hover:text-foreground hover:underline">
              Sign In
            </Link>
            <Link href="/signup" className="font-medium text-primary hover:underline">
              Create Free Account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
