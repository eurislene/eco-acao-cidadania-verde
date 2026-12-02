import { cn } from "@/lib/utils";
import { statusLabel, type ReportStatus } from "@/lib/reports";

const styles: Record<ReportStatus, string> = {
  recebida: "bg-info/12 text-info",
  em_analise: "bg-warning/15 text-warning",
  em_andamento: "bg-clay/15 text-clay",
  resolvida: "bg-success/15 text-success",
  arquivada: "bg-muted text-muted-foreground",
};

export function StatusBadge({ status, className }: { status: ReportStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
        styles[status],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {statusLabel(status)}
    </span>
  );
}
