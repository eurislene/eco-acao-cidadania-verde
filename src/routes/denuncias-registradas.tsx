import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarDays, ChevronLeft, ChevronRight, MapPin, ShieldCheck } from "lucide-react";

import { Logo } from "@/components/brand";
import { RouteError } from "@/components/route-states";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { publicReportsQuery } from "@/lib/public-reports";
import {
  CATEGORIES,
  categoryLabel,
  formatDate,
  isStatus,
  STATUSES,
  type ReportStatus,
} from "@/lib/reports";

type PublicSearch = { categoria?: string; situacao?: ReportStatus; pagina?: number };

const description =
  "Consulte as denúncias ambientais registradas no EcoAção e filtre por categoria e situação. A identidade de quem denuncia é sempre protegida.";

export const Route = createFileRoute("/denuncias-registradas")({
  validateSearch: (s: Record<string, unknown>): PublicSearch => {
    const categoria = s["categoria"];
    const situacao = s["situacao"];
    const pagina = Number(s["pagina"]);
    return {
      ...(typeof categoria === "string" && CATEGORIES.some((c) => c.value === categoria)
        ? { categoria }
        : {}),
      ...(isStatus(situacao) ? { situacao } : {}),
      ...(Number.isInteger(pagina) && pagina > 1 && pagina <= 5000 ? { pagina } : {}),
    };
  },
  loaderDeps: ({ search }) => ({
    categoria: search.categoria,
    situacao: search.situacao,
    pagina: search.pagina,
  }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(publicReportsQuery(toFilters(deps))),
  head: () => ({
    meta: [
      { title: "Denúncias registradas — EcoAção" },
      { name: "description", content: description },
      { property: "og:title", content: "Denúncias registradas — EcoAção" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: RouteError,
  notFoundComponent: () => (
    <p className="p-10 text-center text-muted-foreground">Nada encontrado.</p>
  ),
  component: PublicReports,
});

function toFilters(search: {
  categoria?: string | undefined;
  situacao?: ReportStatus | undefined;
  pagina?: number | undefined;
}) {
  return {
    ...(search.categoria ? { category: search.categoria } : {}),
    ...(search.situacao ? { status: search.situacao } : {}),
    page: search.pagina ?? 1,
  };
}

const storageBase = String(import.meta.env["VITE_SUPABASE_URL"] ?? "").replace(/\/+$/, "");

function PublicReports() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(publicReportsQuery(toFilters(search)));
  const page = search.pagina ?? 1;
  const filtered = Boolean(search.categoria ?? search.situacao);

  function withFilters(next: PublicSearch): PublicSearch {
    return {
      ...(next.categoria ? { categoria: next.categoria } : {}),
      ...(next.situacao ? { situacao: next.situacao } : {}),
      ...(next.pagina && next.pagina > 1 ? { pagina: next.pagina } : {}),
    };
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5">
        <Link to="/" aria-label="EcoAção — início">
          <Logo />
        </Link>
        <nav className="flex items-center gap-2">
          <Button asChild variant="ghost">
            <Link to="/auth">Entrar</Link>
          </Button>
          <Button asChild className="hidden sm:inline-flex">
            <Link to="/denuncias/nova">Registrar denúncia</Link>
          </Button>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20 pt-6">
        <h1 className="text-4xl font-extrabold text-balance sm:text-5xl">Denúncias registradas</h1>
        <p className="mt-3 max-w-2xl text-lg text-muted-foreground">
          Veja o que a comunidade tem registrado e como cada caso está sendo tratado.
        </p>
        <p className="mt-4 inline-flex items-start gap-2 rounded-2xl bg-secondary px-4 py-2.5 text-sm text-secondary-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          A identidade de quem denuncia nunca é exibida. Descrição, local e fotos só aparecem depois
          de revisados pela equipe.
        </p>

        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
          <Select
            value={search.categoria ?? "todas"}
            onValueChange={(value) =>
              void navigate({
                to: ".",
                search: withFilters({
                  ...(value !== "todas" ? { categoria: value } : {}),
                  ...(search.situacao ? { situacao: search.situacao } : {}),
                }),
              })
            }
          >
            <SelectTrigger aria-label="Filtrar por categoria" className="h-11 w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas as categorias</SelectItem>
              {CATEGORIES.map((c) => (
                <SelectItem key={c.value} value={c.value}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={search.situacao ?? "todas"}
            onValueChange={(value) =>
              void navigate({
                to: ".",
                search: withFilters({
                  ...(search.categoria ? { categoria: search.categoria } : {}),
                  ...(isStatus(value) ? { situacao: value } : {}),
                }),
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

        {data.reports.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-dashed border-border p-10 text-center">
            <p className="font-display text-xl font-bold">
              {filtered || page > 1
                ? "Nenhuma denúncia encontrada com esses filtros"
                : "Ainda não há denúncias registradas"}
            </p>
            {(filtered || page > 1) && (
              <Button asChild variant="outline" className="mt-5">
                <Link to="/denuncias-registradas">Limpar filtros</Link>
              </Button>
            )}
          </div>
        ) : (
          <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {data.reports.map((report) => (
              <li
                key={report.id}
                className="flex min-w-0 flex-col rounded-3xl border border-border bg-card p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusBadge status={report.status} />
                  <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                    <CalendarDays className="size-4" aria-hidden="true" />
                    {formatDate(report.registeredOn)}
                  </span>
                </div>
                <h2 className="mt-4 text-xl font-bold">{categoryLabel(report.category)}</h2>
                {report.description ? (
                  <p className="mt-2 line-clamp-6 whitespace-pre-wrap break-words text-muted-foreground">
                    {report.description}
                  </p>
                ) : (
                  <p className="mt-2 text-sm italic text-muted-foreground">
                    Descrição em revisão pela equipe.
                  </p>
                )}
                {report.location && (
                  <p className="mt-3 flex items-start gap-1.5 text-sm font-medium">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="min-w-0 break-words">{report.location}</span>
                  </p>
                )}
                {report.photos.length > 0 && (
                  <ul className="mt-4 grid grid-cols-3 gap-2">
                    {report.photos.map((photo, index) => (
                      <li key={photo}>
                        <a
                          href={storageBase + photo}
                          target="_blank"
                          rel="noreferrer"
                          className="block aspect-square overflow-hidden rounded-xl border border-border bg-muted"
                        >
                          <img
                            src={storageBase + photo}
                            alt={`Foto ${index + 1} — ${categoryLabel(report.category)}`}
                            loading="lazy"
                            className="size-full object-cover"
                          />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}

        {(page > 1 || data.hasMore) && (
          <nav aria-label="Páginas" className="mt-8 flex items-center justify-between gap-3">
            {page > 1 ? (
              <Button asChild variant="outline">
                <Link to="/denuncias-registradas" search={withFilters({ ...search, pagina: page - 1 })}>
                  <ChevronLeft aria-hidden="true" />
                  Anteriores
                </Link>
              </Button>
            ) : (
              <span />
            )}
            <span className="text-sm text-muted-foreground">Página {page}</span>
            {data.hasMore ? (
              <Button asChild variant="outline">
                <Link to="/denuncias-registradas" search={withFilters({ ...search, pagina: page + 1 })}>
                  Próximas
                  <ChevronRight aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <span />
            )}
          </nav>
        )}
      </main>
    </div>
  );
}
