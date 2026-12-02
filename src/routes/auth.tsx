import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { MailCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Logo } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

type Mode = "entrar" | "cadastro" | "recuperar";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { modo?: "cadastro" } =>
    s["modo"] === "cadastro" ? { modo: "cadastro" } : {},
  head: () => ({
    meta: [
      { title: "Entrar ou criar conta — EcoAção" },
      { name: "description", content: "Entre na sua conta EcoAção ou cadastre-se para registrar e acompanhar denúncias ambientais." },
      { property: "og:title", content: "Entrar ou criar conta — EcoAção" },
      { property: "og:description", content: "Entre na sua conta EcoAção ou cadastre-se para registrar e acompanhar denúncias ambientais." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const email = z.string().trim().email("Informe um e-mail válido").max(255);
const signInSchema = z.object({ email, password: z.string().min(1, "Informe sua senha") });
const signUpSchema = z.object({
  fullName: z.string().trim().min(2, "Informe seu nome").max(120, "Nome muito longo"),
  phone: z
    .string()
    .trim()
    .min(8, "Informe um telefone com DDD")
    .max(30, "Telefone muito longo")
    .regex(/^[0-9()+\-\s]+$/, "Use apenas números no telefone"),
  email,
  password: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres").max(72),
});

function translateError(message: string): string {
  if (/invalid login credentials/i.test(message)) return "E-mail ou senha incorretos.";
  if (/email not confirmed/i.test(message))
    return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  if (/already registered/i.test(message)) return "Já existe uma conta com este e-mail.";
  if (/rate limit|too many/i.test(message))
    return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
  if (/password/i.test(message) && /weak|pwned|leaked/i.test(message))
    return "Essa senha é muito fraca ou já apareceu em vazamentos. Escolha outra.";
  return "Não foi possível concluir. Tente novamente.";
}

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>(search.modo === "cadastro" ? "cadastro" : "entrar");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sentTo, setSentTo] = useState<{ email: string; kind: "confirm" | "reset" } | null>(null);

  // Signed-in visitors skip this page.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/denuncias", replace: true });
    });
  }, [navigate]);

  function switchMode(next: Mode) {
    setMode(next);
    setErrors({});
  }

  function fieldErrors(issues: z.core.$ZodIssue[]) {
    const next: Record<string, string> = {};
    for (const issue of issues) {
      const key = String(issue.path[0] ?? "form");
      if (!next[key]) next[key] = issue.message;
    }
    setErrors(next);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = {
      fullName: String(form.get("fullName") ?? ""),
      phone: String(form.get("phone") ?? ""),
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
    };
    setErrors({});

    if (mode === "entrar") {
      const parsed = signInSchema.safeParse(values);
      if (!parsed.success) return fieldErrors(parsed.error.issues);
      setLoading(true);
      const { error } = await supabase.auth.signInWithPassword(parsed.data);
      setLoading(false);
      if (error) return toast.error(translateError(error.message));
      void navigate({ to: "/denuncias", replace: true });
      return;
    }

    if (mode === "cadastro") {
      const parsed = signUpSchema.safeParse(values);
      if (!parsed.success) return fieldErrors(parsed.error.issues);
      setLoading(true);
      const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          emailRedirectTo: window.location.origin,
          data: { full_name: parsed.data.fullName, phone: parsed.data.phone },
        },
      });
      setLoading(false);
      if (error) return toast.error(translateError(error.message));
      if (data.user && (data.user.identities?.length ?? 0) === 0) {
        return toast.error("Já existe uma conta com este e-mail. Tente entrar.");
      }
      if (data.session) {
        void navigate({ to: "/denuncias", replace: true });
        return;
      }
      setSentTo({ email: parsed.data.email, kind: "confirm" });
      return;
    }

    const parsed = email.safeParse(values.email);
    if (!parsed.success) return fieldErrors(parsed.error.issues.map((i) => ({ ...i, path: ["email"] })));
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (error) return toast.error(translateError(error.message));
    setSentTo({ email: parsed.data, kind: "reset" });
  }

  const titles: Record<Mode, { title: string; text: string; action: string }> = {
    entrar: { title: "Bem-vindo de volta", text: "Entre para acompanhar suas denúncias.", action: "Entrar" },
    cadastro: { title: "Crie sua conta", text: "Leva menos de um minuto.", action: "Criar conta" },
    recuperar: {
      title: "Recuperar senha",
      text: "Enviaremos um link para você criar uma nova senha.",
      action: "Enviar link",
    },
  };
  const copy = titles[mode];

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-forest p-12 text-forest-foreground lg:flex">
        <Link to="/">
          <Logo className="text-forest-foreground" />
        </Link>
        <div>
          <p className="font-display text-5xl font-extrabold leading-tight">
            Cada registro é um passo para um lugar melhor.
          </p>
          <p className="mt-6 max-w-md text-forest-foreground/75">
            Suas denúncias ficam protegidas: só você e a equipe responsável têm acesso.
          </p>
        </div>
        <span className="size-20 rounded-full bg-accent" aria-hidden="true" />
      </aside>

      <main className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <Link to="/" className="lg:hidden">
            <Logo />
          </Link>

          {sentTo ? (
            <div className="mt-8 lg:mt-0">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-primary">
                <MailCheck className="size-7" aria-hidden="true" />
              </span>
              <h1 className="mt-6 text-3xl font-bold">Confira seu e-mail</h1>
              <p className="mt-3 text-muted-foreground">
                {sentTo.kind === "confirm"
                  ? "Enviamos um link de confirmação para "
                  : "Se houver uma conta com este endereço, enviamos um link para criar uma nova senha em "}
                <strong className="text-foreground">{sentTo.email}</strong>.
                {sentTo.kind === "confirm" && " Abra o link para ativar sua conta e depois entre."}
              </p>
              <Button
                className="mt-8 w-full"
                variant="outline"
                onClick={() => {
                  setSentTo(null);
                  switchMode("entrar");
                }}
              >
                Voltar para entrar
              </Button>
            </div>
          ) : (
            <>
              <h1 className="mt-8 text-3xl font-bold lg:mt-0">{copy.title}</h1>
              <p className="mt-2 text-muted-foreground">{copy.text}</p>

              <form onSubmit={onSubmit} noValidate className="mt-8 space-y-4">
                {mode === "cadastro" && (
                  <>
                    <Field id="fullName" label="Nome completo" error={errors["fullName"]}>
                      <Input id="fullName" name="fullName" autoComplete="name" maxLength={120} />
                    </Field>
                    <Field id="phone" label="Telefone" error={errors["phone"]}>
                      <Input
                        id="phone"
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        placeholder="(00) 00000-0000"
                        maxLength={30}
                      />
                    </Field>
                  </>
                )}
                <Field id="email" label="E-mail" error={errors["email"]}>
                  <Input id="email" name="email" type="email" autoComplete="email" maxLength={255} />
                </Field>
                {mode !== "recuperar" && (
                  <Field id="password" label="Senha" error={errors["password"]}>
                    <Input
                      id="password"
                      name="password"
                      type="password"
                      autoComplete={mode === "cadastro" ? "new-password" : "current-password"}
                      maxLength={72}
                    />
                  </Field>
                )}
                {mode === "entrar" && (
                  <button
                    type="button"
                    className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                    onClick={() => switchMode("recuperar")}
                  >
                    Esqueci minha senha
                  </button>
                )}
                <Button type="submit" className="h-11 w-full text-base" disabled={loading}>
                  {loading ? "Aguarde..." : copy.action}
                </Button>
              </form>

              <p className="mt-6 text-sm text-muted-foreground">
                {mode === "entrar" ? "Ainda não tem conta? " : "Já tem conta? "}
                <button
                  type="button"
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                  onClick={() => switchMode(mode === "entrar" ? "cadastro" : "entrar")}
                >
                  {mode === "entrar" ? "Criar conta" : "Entrar"}
                </button>
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
