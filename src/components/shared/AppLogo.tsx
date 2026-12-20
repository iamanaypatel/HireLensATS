import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface AppLogoProps {
  href?: string;
  className?: string;
  size?: "sm" | "md";
  collapsed?: boolean;
  tone?: "auto" | "light";
}

/**
 * Official HireLens ATS optical lens & resume checkmark mark.
 */
export function HireLensMark({ className }: { className?: string }) {
  return (
    <Image
      src="/logo-mark.png"
      alt="HireLens ATS"
      width={64}
      height={64}
      priority
      unoptimized
      className={cn("h-6 w-6 object-contain select-none", className)}
    />
  );
}

export function AppLogo({
  href = "/",
  className,
  size = "md",
  collapsed = false,
  tone = "auto",
}: AppLogoProps) {
  const isLightBackdrop = tone === "light";

  const content = collapsed ? (
    <span
      className={cn(
        "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors",
        isLightBackdrop
          ? "bg-white/95 p-0.5 ring-1 ring-white/25 shadow-sm"
          : "bg-transparent dark:bg-white/95 dark:p-0.5 dark:ring-1 dark:ring-white/15",
        "print:bg-transparent print:p-0 print:ring-0 print:shadow-none",
        className
      )}
    >
      <Image
        src="/logo-mark.png"
        alt="HireLens ATS"
        width={64}
        height={64}
        priority
        unoptimized
        className="h-9 w-9 object-contain select-none"
      />
    </span>
  ) : (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-xl transition-colors",
        isLightBackdrop
          ? "bg-white/95 px-2.5 py-1 ring-1 ring-white/25 shadow-sm"
          : "dark:bg-white/95 dark:px-2 dark:py-0.5 dark:ring-1 dark:ring-white/15",
        "print:bg-transparent print:p-0 print:ring-0 print:shadow-none",
        className
      )}
    >
      <Image
        src="/logo.png"
        alt="HireLens ATS"
        width={974}
        height={330}
        priority
        unoptimized
        className={cn(
          "w-auto object-contain select-none",
          size === "sm" ? "h-8" : "h-9 sm:h-10"
        )}
      />
    </span>
  );

  if (!href) return content;

  return (
    <Link
      href={href}
      aria-label="HireLens ATS Home"
      className="inline-flex items-center rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {content}
    </Link>
  );
}
