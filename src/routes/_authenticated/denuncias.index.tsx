import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Plus } from "lucide-react";

import { RouteError, RouteNotFound } from "@/components/route-states";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  categoryLabel,
  formatDateTime,
  isStatus,
  myReportsQuery,
  STATUSES,
  type ReportStatus,
} from "@/lib/reports";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/denuncias/")({
  validateSearch: (s: Record<string, unknown>): { status?: ReportStatus } => {
    const status = s["status"];
    return isStatus(status) ? { status } : {};
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(myReportsQuery(context.user.id)),
  head: () => ({
    meta: [
      { title: "Minhas denúncias — EcoAção" },
      { name: "description", content: "Histórico das denúncias ambientais que você registrou no EcoAção." },
      { property: "og:title", content: "Minhas denúncias — EcoAção" },
      { property: "og:description", content: "Histórico das denúncias ambientais que você registrou no EcoAção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: MyReports,
});

function MyReports() {
  const { user } = Route.useRouteContext();
  const { status } = Route.useSearch();
  const { data: reports } = useSuspenseQuery(myReportsQuery(user.id));
  const visible = status ? reports.filter((r) => r.status === status) : reports;
  const open = reports.filter((r) => r.status !== "resolvida" && r.status !== "arquivada").length;
  const solved = reports.filter((r) => r.status === "resolvida").length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold sm:text-4xl">Minhas denúncias</h1>
          <p className="mt-2 text-muted-foreground">
            Acompanhe o histórico e a situação de cada solicitação.
          </p>
        </div>
        <Button asChild size="lg">
          <Link to="/denuncias/nova">
            <Plus aria-hidden="true" />
            Nova denúncia
          </Link>
        </Button>
      </div>

      <dl className="mt-8 grid grid-cols-3 gap-3">
        {[
          { label: "Registradas", value: reports.length },
          { label: "Em aberto", value: open },
          { label: "Resolvidas", value: solved },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <dt className="text-sm text-muted-foreground">{item.label}</dt>
            <dd className="mt-1 font-display text-3xl font-extrabold">{item.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filtrar por situação">
        <FilterLink label="Todas" active={!status} search={{}} />
        {STATUSES.map((s) => (
          <FilterLink key={s.value} label={s.label} active={status === s.value} search={{ status: s.value }} />
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-dashed border-border p-10 text-center">
          <p className="font-display text-xl font-bold">
            {reports.length === 0 ? "Você ainda não registrou denúncias" : "Nenhuma denúncia nesta situação"}
          </p>
          <p className="mt-2 text-muted-foreground">
            {reports.length === 0
              ? "Quando registrar a primeira, ela aparece aqui com o protocolo."
              : "Escolha outra situação para ver as demais."}
          </p>
          {reports.length === 0 && (
            <Button asChild className="mt-6">
              <Link to="/denuncias/nova">Registrar denúncia</Link>
            </Button>
          )}
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {visible.map((report) => (
            <li key={report.id}>
              <Link
                to="/denuncias/$protocolo"
                params={{ protocolo: report.protocol }}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border border-border bg-card p-5 transition-shadow hover:shadow-soft"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-bold text-primary">{report.protocol}</span>
                    <StatusBadge status={report.status} />
                  </div>
                  <p className="mt-2 truncate text-lg font-semibold">{report.title}</p>
                  <p className="mt-1 truncate text-sm text-muted-foreground">
                    {categoryLabel(report.category)} · {report.location} · {formatDateTime(report.created_at)}
                  </p>
                </div>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FilterLink({
  label,
  active,
  search,
}: {
  label: string;
  active: boolean;
  search: { status?: ReportStatus };
}) {
  return (
    <Link
      to="/denuncias"
      search={search}
      aria-current={active ? "true" : undefined}
      className={cn(
        "shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
}
