import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizeProtocol } from "@/lib/reports";

export const Route = createFileRoute("/_authenticated/consulta")({
  head: () => ({
    meta: [
      { title: "Consultar protocolo — EcoAção" },
      { name: "description", content: "Digite o número do protocolo para ver a situação da sua denúncia." },
      { property: "og:title", content: "Consultar protocolo — EcoAção" },
      { property: "og:description", content: "Digite o número do protocolo para ver a situação da sua denúncia." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProtocolLookup,
});

function ProtocolLookup() {
  const navigate = useNavigate();
  const [error, setError] = useState("");

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const protocol = normalizeProtocol(String(new FormData(event.currentTarget).get("protocol") ?? ""));
    if (!/^ECO-\d{4}-\d{6,}$/.test(protocol)) {
      setError("Digite o protocolo no formato ECO-2026-000001.");
      return;
    }
    setError("");
    void navigate({ to: "/denuncias/$protocolo", params: { protocolo: protocol } });
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-3xl font-bold sm:text-4xl">Consultar protocolo</h1>
      <p className="mt-2 text-muted-foreground">
        Digite o número que você recebeu ao registrar a denúncia.
      </p>
      <form onSubmit={onSubmit} noValidate className="mt-8 rounded-3xl border border-border bg-card p-6 sm:p-8">
        <Label htmlFor="protocol">Número do protocolo</Label>
        <div className="mt-1.5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <Input
            id="protocol"
            name="protocol"
            placeholder="ECO-2026-000001"
            autoComplete="off"
            maxLength={30}
            className="h-12 font-display text-lg font-bold uppercase"
          />
          <Button type="submit" size="lg" className="h-12">
            <Search aria-hidden="true" />
            Consultar
          </Button>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}
