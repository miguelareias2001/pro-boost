"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";

interface LanguageToggleProps {
  currentLocale: "en" | "pt";
  enHref: string;
  ptHref: string;
  className?: string;
}

export function LanguageToggle({
  currentLocale,
  enHref,
  ptHref,
  className,
}: LanguageToggleProps) {
  return (
    <div className={cn("flex items-center gap-1 text-xs", className)}>
      <Link
        href={enHref}
        className={cn(
          "rounded px-2 py-1 transition-colors",
          currentLocale === "en"
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
        )}
        aria-current={currentLocale === "en" ? "true" : undefined}
      >
        EN
      </Link>
      <Link
        href={ptHref}
        className={cn(
          "rounded px-2 py-1 transition-colors",
          currentLocale === "pt"
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
        )}
        aria-current={currentLocale === "pt" ? "true" : undefined}
      >
        PT
      </Link>
    </div>
  );
}
