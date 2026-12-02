import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Criar nova senha — EcoAção" },
      { name: "description", content: "Defina uma nova senha para a sua conta EcoAção." },
      { property: "og:title", content: "Criar nova senha — EcoAção" },
      { property: "og:description", content: "Defina uma nova senha para a sua conta EcoAção." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [state, setState] = useState<"checking" | "ready" | "invalid">("checking");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // The recovery link signs the visitor in; give the session a moment to arrive from the URL.
    const fromLink = window.location.hash.includes("type=recovery");
    let cancelled = false;
    let tries = 0;
    async function check() {
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      if (data.session) return setState("ready");
      tries += 1;
      if (fromLink && tries < 10) window.setTimeout(() => void check(), 400);
      else setState("invalid");
    }
    void check();
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");
    if (password.length < 8) return setError("A senha precisa ter pelo menos 8 caracteres.");
    if (password !== confirm) return setError("As senhas não são iguais.");
    setError("");
    setSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (updateError) return setError("Não foi possível salvar. Tente outra senha.");
    toast.success("Senha alterada com sucesso.");
    void navigate({ to: "/denuncias", replace: true });
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm">
        <Link to="/">
          <Logo />
        </Link>
        {state === "checking" && <p className="mt-8 text-muted-foreground">Verificando o link...</p>}
        {state === "invalid" && (
          <>
            <h1 className="mt-8 text-3xl font-bold">Link inválido ou expirado</h1>
            <p className="mt-2 text-muted-foreground">Peça um novo link para criar sua senha.</p>
            <Button asChild className="mt-6 w-full">
              <Link to="/auth">Voltar para entrar</Link>
            </Button>
          </>
        )}
        {state === "ready" && (
          <>
            <h1 className="mt-8 text-3xl font-bold">Criar nova senha</h1>
            <form onSubmit={onSubmit} noValidate className="mt-8 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="password">Nova senha</Label>
                <Input id="password" name="password" type="password" autoComplete="new-password" maxLength={72} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm">Repita a nova senha</Label>
                <Input id="confirm" name="confirm" type="password" autoComplete="new-password" maxLength={72} />
              </div>
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button type="submit" className="h-11 w-full text-base" disabled={saving}>
                {saving ? "Salvando..." : "Salvar nova senha"}
              </Button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
