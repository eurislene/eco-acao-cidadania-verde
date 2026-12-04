import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Camera,
  ClipboardList,
  Eye,
  Flame,
  Leaf,
  PawPrint,
  Search,
  Trash2,
  Trees,
  Waves,
} from "lucide-react";

import { Logo } from "@/components/brand";
import { Button } from "@/components/ui/button";

const description =
  "Registre denúncias ambientais com fotos, receba um protocolo e acompanhe cada etapa da sua solicitação.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "EcoAção — denúncias ambientais com protocolo" },
      { name: "description", content: description },
      { property: "og:title", content: "EcoAção — denúncias ambientais com protocolo" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const steps = [
  {
    icon: Camera,
    title: "Registre",
    text: "Descreva o problema, informe o local e envie fotos do que encontrou.",
  },
  {
    icon: ClipboardList,
    title: "Receba o protocolo",
    text: "Cada denúncia ganha um número único para você guardar e consultar.",
  },
  {
    icon: Search,
    title: "Acompanhe",
    text: "Veja a situação e as respostas da equipe em cada etapa.",
  },
];

const topics = [
  { icon: Trees, label: "Desmatamento" },
  { icon: Flame, label: "Queimadas" },
  { icon: Trash2, label: "Lixo irregular" },
  { icon: Waves, label: "Poluição da água" },
  { icon: PawPrint, label: "Maus-tratos a animais" },
  { icon: Leaf, label: "Outros problemas" },
];

function Index() {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5">
        <Link to="/" aria-label="EcoAção — início">
          <Logo />
        </Link>
        <nav className="flex items-center gap-2">
          <Button asChild variant="ghost" className="hidden md:inline-flex">
            <Link to="/denuncias-registradas">Ver denúncias registradas</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link to="/auth">Entrar</Link>
          </Button>
          <Button asChild className="hidden sm:inline-flex">
            <Link to="/auth" search={{ modo: "cadastro" }}>
              Criar conta
            </Link>
          </Button>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl gap-12 px-5 pb-20 pt-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:pt-16">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-sm font-medium text-secondary-foreground">
              <Leaf className="size-4" aria-hidden="true" />
              Participação e responsabilidade ambiental
            </p>
            <h1 className="mt-6 text-5xl font-extrabold leading-[1.02] text-balance sm:text-6xl lg:text-7xl">
              Viu um problema ambiental? <span className="text-primary">Registre e acompanhe.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">
              No EcoAção você denuncia ocorrências com fotos, recebe um protocolo e acompanha o
              andamento até a solução. Cuidar do lugar onde vivemos começa com um registro.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-12 px-7 text-base">
                <Link to="/denuncias/nova">Registrar denúncia</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 px-7 text-base">
                <Link to="/consulta">Consultar protocolo</Link>
              </Button>
            </div>
            <Link
              to="/denuncias-registradas"
              className="mt-5 inline-flex max-w-full flex-wrap items-center gap-2 rounded-full bg-secondary px-5 py-3 font-semibold text-secondary-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <Eye className="size-5 shrink-0" aria-hidden="true" />
              Ver denúncias registradas
              <span className="font-normal text-secondary-foreground/70">
                · sem precisar de conta
              </span>
            </Link>
          </div>

          <div className="relative" aria-hidden="true">
            <div className="absolute -inset-4 rounded-[2.5rem] bg-forest" />
            <div className="absolute -right-2 -top-8 size-28 rounded-full bg-accent" />
            <div className="relative m-4 rounded-3xl bg-card p-6 shadow-soft">
              <div className="flex items-center justify-between gap-3">
                <span className="font-display text-sm font-bold tracking-wide text-muted-foreground">
                  PROTOCOLO
                </span>
                <span className="rounded-full bg-warning/15 px-2.5 py-1 text-xs font-semibold text-warning">
                  Em análise
                </span>
              </div>
              <p className="mt-1 font-display text-3xl font-extrabold">ECO-2026-000128</p>
              <p className="mt-4 font-semibold">Descarte de entulho na margem do córrego</p>
              <p className="mt-1 text-sm text-muted-foreground">Rua das Acácias, próximo à ponte</p>
              <ol className="mt-6 space-y-4 border-l-2 border-border pl-5 text-sm">
                <li className="relative">
                  <span className="absolute -left-[1.72rem] top-1 size-3 rounded-full bg-primary" />
                  <p className="font-semibold">Denúncia registrada</p>
                  <p className="text-muted-foreground">3 fotos enviadas</p>
                </li>
                <li className="relative">
                  <span className="absolute -left-[1.72rem] top-1 size-3 rounded-full bg-primary" />
                  <p className="font-semibold">Em análise pela equipe</p>
                  <p className="text-muted-foreground">Vistoria agendada no local</p>
                </li>
                <li className="relative text-muted-foreground">
                  <span className="absolute -left-[1.72rem] top-1 size-3 rounded-full bg-border" />
                  <p className="font-semibold">Resolvida</p>
                </li>
              </ol>
            </div>
          </div>
        </section>

        <section className="bg-forest text-forest-foreground">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <h2 className="max-w-2xl text-3xl font-bold sm:text-4xl">Como funciona</h2>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {steps.map((step, i) => (
                <div
                  key={step.title}
                  className="rounded-3xl border border-forest-foreground/15 p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
                      <step.icon className="size-6" aria-hidden="true" />
                    </span>
                    <span className="font-display text-4xl font-extrabold text-forest-foreground/25">
                      {i + 1}
                    </span>
                  </div>
                  <h3 className="mt-6 text-xl font-bold">{step.title}</h3>
                  <p className="mt-2 text-forest-foreground/75">{step.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="max-w-2xl text-3xl font-bold sm:text-4xl">O que você pode denunciar</h2>
          <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {topics.map((topic) => (
              <li
                key={topic.label}
                className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                  <topic.icon className="size-5" aria-hidden="true" />
                </span>
                <span className="font-semibold">{topic.label}</span>
              </li>
            ))}
          </ul>

          <div className="mt-16 grid gap-6 rounded-[2rem] bg-accent p-8 text-accent-foreground sm:p-12 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <div>
              <h2 className="text-3xl font-bold sm:text-4xl">Sua denúncia faz diferença.</h2>
              <p className="mt-3 max-w-xl text-accent-foreground/80">
                Crie sua conta gratuita e ajude a construir uma sociedade mais consciente e
                sustentável.
              </p>
            </div>
            <Button asChild size="lg" className="h-12 px-7 text-base">
              <Link to="/auth" search={{ modo: "cadastro" }}>
                Criar minha conta
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-8 text-sm text-muted-foreground">
          <Logo className="text-base text-foreground" />
          <p>Seus dados são privados: só você e a equipe responsável veem suas denúncias.</p>
        </div>
      </footer>
    </div>
  );
}
