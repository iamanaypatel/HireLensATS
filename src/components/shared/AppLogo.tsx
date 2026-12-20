import Link from "next/link";
import { ScanSearch } from "lucide-react";
import { cn } from "@/lib/utils";

interface AppLogoProps {
  href?: string;
  className?: string;
  size?: "sm" | "md";
}

export function AppLogo({ href = "/", className, size = "md" }: AppLogoProps) {
  const iconBox = size === "sm" ? "h-8 w-8 rounded-lg" : "h-9 w-9 rounded-xl";
  const iconSize = size === "sm" ? "h-4 w-4" : "h-5 w-5";

  const content = (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "flex items-center justify-center bg-primary text-primary-foreground shadow-sm shadow-indigo-900/20",
          iconBox
        )}
      >
        <ScanSearch className={iconSize} strokeWidth={2.2} />
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-[15px] font-semibold tracking-tight text-slate-900">
          HireLens
          <span className="ml-1 font-medium text-primary">ATS</span>
        </span>
      </span>
    </span>
  );

  if (!href) return content;

  return (
    <Link href={href} className="inline-flex items-center focus:outline-none">
      {content}
    </Link>
  );
}
