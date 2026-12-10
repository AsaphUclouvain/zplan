import { cn } from "@/lib/utils";

/**
 * The Z Plan mark: a rounded square in the accent, holding a Z drawn as a
 * path that steps down like a plan across days. The word is set in the UI
 * font, so it stays sharp at every size.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-6", className)} aria-hidden>
      <rect width="24" height="24" rx="6.5" fill="var(--primary)" />
      <path
        d="M7 7.5h10L7 16.5h10"
        fill="none"
        stroke="white"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="17" cy="7.5" r="1.6" fill="oklch(0.86 0.12 85)" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className="text-[15px] font-semibold tracking-tight text-foreground">Z Plan</span>
    </span>
  );
}
