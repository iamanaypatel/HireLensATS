import Link from "next/link";
import { ArrowLeft, FileQuestion } from "lucide-react";
import { AppLogo } from "@/components/shared/AppLogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-background px-4 py-16 text-center">
      <div className="bg-subtle-grid pointer-events-none absolute inset-0 opacity-50" />
      <div className="relative mb-8">
        <AppLogo href="/" />
      </div>

      <div className="relative w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-200/80 bg-indigo-50 text-primary dark:border-indigo-500/25 dark:bg-indigo-500/15 dark:text-indigo-300">
          <FileQuestion className="h-6 w-6" />
        </div>

        <Badge variant="outline" className="mb-3 font-mono text-[11px]">
          HTTP 404
        </Badge>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Page not found
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          The page or report you requested doesn&apos;t exist or you don&apos;t
          have permission to view it.
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Button asChild>
            <Link href="/">
              <ArrowLeft className="h-4 w-4" />
              Return to HireLens ATS
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/login">Sign in</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
