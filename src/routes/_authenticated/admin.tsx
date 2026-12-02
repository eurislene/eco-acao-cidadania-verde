import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";

import { RouteError, RouteNotFound } from "@/components/route-states";
import { StatusBadge } from "@/components/status-badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  adminCountsQuery,
  adminReportsQuery,
  categoryLabel,
  formatDateTime,
  isStatus,
  STATUSES,
  type ReportStatus,
} from "@/lib/reports";

type AdminSearch = { status?: ReportStatus; q?: string };

export const Route = createFileRoute("/_authenticated/admin")({
  validateSearch: (s: Record<string, unknown>): AdminSearch => {
    const status = s["status"];
    const q = s["q"];
    return {
      ...(isStatus(status) ? { status } : {}),
      ...(typeof q === "string" && q.trim() ? { q: q.slice(0, 80) } : {}),
    };
  },
  // Page guard only; the database rules decide what an account can actually read or change.
  beforeLoad: ({ context }) => {
    if (!context.isAdmin) throw redirect({ to: "/denuncias" });
  },
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(adminReportsQuery()),
      context.queryClient.ensureQueryData(adminCountsQuery()),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Painel administrativo — EcoAção" },
      { name: "description", content: "Gerencie as denúncias recebidas no EcoAção." },
      { property: "og:title", content: "Painel administrativo — EcoAção" },
      { property: "og:description", content: "Gerencie as denúncias recebidas no EcoAção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: AdminPage,
});

function AdminPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: reports } = useSuspenseQuery(adminReportsQuery());
  const { data: counts } = useSuspenseQuery(adminCountsQuery());
  const total = STATUSES.reduce((sum, s) => sum + counts[s.value], 0);

  const term = (search.q ?? "").trim().toLowerCase();
  const visible = reports.filter((r) => {
    if (search.status && r.status !== search.status) return false;
    if (!term) return true;
    return [r.protocol, r.title, r.location, r.profiles?.full_name ?? "", categoryLabel(r.category)]
      .join(" ")
      .toLowerCase()
      .includes(term);
  });

  function update(next: AdminSearch) {
    void navigate({ to: ".", search: next, replace: true });
  }

  return (
    <div>
      <h1 className="text-3xl font-bold sm:text-4xl">Painel administrativo</h1>
      <p className="mt-2 text-muted-foreground">
        {total} {total === 1 ? "denúncia recebida" : "denúncias recebidas"} no total.
      </p>

      <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {STATUSES.map((s) => (
          <div key={s.value} className="rounded-2xl border border-border bg-card p-4">
            <dt className="text-sm text-muted-foreground">{s.label}</dt>
            <dd className="mt-1 font-display text-3xl font-extrabold">{counts[s.value]}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <Input
          aria-label="Buscar denúncias"
          placeholder="Buscar por protocolo, título, local ou nome"
          value={search.q ?? ""}
          maxLength={80}
          className="h-11 bg-card"
          onChange={(event) =>
            update({
              ...(search.status ? { status: search.status } : {}),
              ...(event.target.value ? { q: event.target.value } : {}),
            })
          }
        />
        <Select
          value={search.status ?? "todas"}
          onValueChange={(value) =>
            update({
              ...(isStatus(value) ? { status: value } : {}),
              ...(search.q ? { q: search.q } : {}),
            })
          }
        >
          <SelectTrigger aria-label="Filtrar por situação" className="h-11 w-full bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas as situações</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {visible.length === 0 ? (
        <p className="mt-6 rounded-3xl border border-dashed border-border p-10 text-center text-muted-foreground">
          {reports.length === 0
            ? "Nenhuma denúncia recebida ainda."
            : "Nenhuma denúncia corresponde à busca."}
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {visible.map((report) => (
            <li key={report.id}>
              <Link
                to="/denuncias/$protocolo"
                params={{ protocolo: report.protocol }}
                className="grid gap-3 rounded-2xl border border-border bg-card p-5 transition-shadow hover:shadow-soft sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
              >
                <div className="min-w-0">
                  <span className="font-display text-sm font-bold text-primary">{report.protocol}</span>
                  <p className="mt-1 truncate text-lg font-semibold">{report.title}</p>
                  <p className="mt-1 truncate text-sm text-muted-foreground">
                    {categoryLabel(report.category)} · {report.location}
                  </p>
                  <p className="mt-1 truncate text-sm text-muted-foreground">
                    {report.profiles?.full_name || "Sem nome"} · {formatDateTime(report.created_at)}
                  </p>
                </div>
                <StatusBadge status={report.status} className="justify-self-start" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {reports.length === 500 && (
        <p className="mt-4 text-sm text-muted-foreground">Mostrando as 500 denúncias mais recentes.</p>
      )}
    </div>
  );
}
