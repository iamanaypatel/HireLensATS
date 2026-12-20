import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { AppLogo } from "@/components/shared/AppLogo";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <AppLogo href="/" size="sm" />
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span className="hidden sm:inline">Protected by Supabase Auth &amp; RLS</span>
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md">{children}</div>
      </main>

      <footer className="py-5 text-center text-xs text-slate-500">
        <Link href="/" className="hover:text-slate-800 hover:underline">
          ← Back to HireLens ATS
        </Link>
      </footer>
    </div>
  );
}
