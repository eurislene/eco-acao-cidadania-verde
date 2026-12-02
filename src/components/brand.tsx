import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-display text-lg font-bold", className)}>
      <svg viewBox="0 0 64 64" className="size-8 shrink-0" aria-hidden="true">
        <rect width="64" height="64" rx="16" className="fill-primary" />
        <path
          d="M46 16c-16 0-28 8-28 21 0 3 1 6 2 8 4-12 12-19 21-23-8 6-14 14-17 26h5c1-3 2-5 3-7 12 0 18-9 14-25z"
          className="fill-accent"
        />
      </svg>
      EcoAção
    </span>
  );
}
