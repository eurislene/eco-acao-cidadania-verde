import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ImagePlus, X } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toCleanJpeg } from "@/lib/images";
import {
  CATEGORIES,
  MAX_PHOTO_BYTES,
  MAX_PHOTOS,
  PHOTO_BUCKET,
  PHOTO_TYPES,
  reportSchema,
} from "@/lib/reports";

export const Route = createFileRoute("/_authenticated/denuncias/nova")({
  head: () => ({
    meta: [
      { title: "Nova denúncia — EcoAção" },
      { name: "description", content: "Registre uma denúncia ambiental com descrição, local e fotos." },
      { property: "og:title", content: "Nova denúncia — EcoAção" },
      { property: "og:description", content: "Registre uma denúncia ambiental com descrição, local e fotos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NewReport,
});

function NewReport() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [category, setCategory] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const today = new Date().toLocaleDateString("en-CA");

  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  function addFiles(list: FileList | null) {
    if (!list) return;
    const next = [...files];
    for (const file of Array.from(list)) {
      if (!PHOTO_TYPES.includes(file.type)) {
        toast.error(`"${file.name}" não é uma foto JPG, PNG ou WEBP.`);
      } else if (file.size > MAX_PHOTO_BYTES) {
        toast.error(`"${file.name}" tem mais de 5 MB.`);
      } else if (next.length >= MAX_PHOTOS) {
        toast.error(`Você pode enviar até ${MAX_PHOTOS} fotos.`);
        break;
      } else {
        next.push(file);
      }
    }
    setFiles(next);
  }

  const create = useMutation({
    mutationFn: async (input: {
      category: string;
      title: string;
      description: string;
      location: string;
      occurredOn: string;
    }) => {
      const { data: report, error } = await supabase
        .from("reports")
        .insert({
          protocol: "",
          user_id: user.id,
          category: input.category,
          title: input.title,
          description: input.description,
          location: input.location,
          occurred_on: input.occurredOn || null,
        })
        .select("id, protocol")
        .single();
      if (error) throw error;

      let failed = 0;
      for (const file of files) {
        const path = `${user.id}/${report.id}/${crypto.randomUUID()}.jpg`;
        // Photos are redrawn before sending, so location and camera data embedded in the file never leave the device.
        const clean = await toCleanJpeg(file).catch(() => null);
        if (!clean) {
          failed += 1;
          continue;
        }
        const upload = await supabase.storage
          .from(PHOTO_BUCKET)
          .upload(path, clean, { contentType: "image/jpeg" });
        if (upload.error) {
          failed += 1;
          continue;
        }
        const saved = await supabase.from("report_photos").insert({ report_id: report.id, path });
        if (saved.error) failed += 1;
      }
      return { protocol: report.protocol, failed };
    },
    onSuccess: async ({ protocol, failed }) => {
      await queryClient.invalidateQueries({ queryKey: ["reports"] });
      if (failed > 0) {
        toast.warning(`Denúncia registrada, mas ${failed} foto(s) não foram enviadas.`);
      } else {
        toast.success(`Denúncia registrada. Protocolo ${protocol}`);
      }
      void navigate({ to: "/denuncias/$protocolo", params: { protocolo: protocol } });
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : String((error as { message?: unknown }).message ?? "");
      if (message.includes("report_rate_limit_hour")) {
        toast.error("Você já registrou 5 denúncias na última hora. Aguarde um pouco para enviar outra.");
      } else if (message.includes("report_rate_limit_day")) {
        toast.error("Você atingiu o limite de 20 denúncias por dia. Tente novamente amanhã.");
      } else {
        toast.error("Não foi possível registrar a denúncia. Tente novamente.");
      }
    },
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    // Hidden field that people never see: only automated senders fill it in.
    if (String(form.get("website") ?? "") !== "") return;
    const parsed = reportSchema.safeParse({
      category,
      title: String(form.get("title") ?? ""),
      description: String(form.get("description") ?? ""),
      location: String(form.get("location") ?? ""),
      occurredOn: String(form.get("occurredOn") ?? ""),
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }
    if (parsed.data.occurredOn && parsed.data.occurredOn > today) {
      setErrors({ occurredOn: "A data não pode ser no futuro" });
      return;
    }
    setErrors({});
    create.mutate(parsed.data);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-bold sm:text-4xl">Nova denúncia</h1>
      <p className="mt-2 text-muted-foreground">
        Conte o que você viu. Quanto mais detalhes, mais fácil para a equipe agir.
      </p>

      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-6 rounded-3xl border border-border bg-card p-6 sm:p-8">
        <div className="hidden" aria-hidden="true">
          <label htmlFor="website">Não preencha este campo</label>
          <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="category">Categoria</Label>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger id="category" className="w-full">
              <SelectValue placeholder="Escolha o tipo de problema" />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIES.map((c) => (
                <SelectItem key={c.value} value={c.value}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError message={errors["category"]} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="title">Título</Label>
          <Input id="title" name="title" maxLength={120} placeholder="Ex.: Lixo acumulado na beira do rio" />
          <FieldError message={errors["title"]} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="description">Descrição do problema</Label>
          <Textarea
            id="description"
            name="description"
            rows={6}
            maxLength={4000}
            placeholder="O que está acontecendo? Desde quando? Quem ou o que está sendo afetado?"
          />
          <FieldError message={errors["description"]} />
        </div>

        <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_12rem]">
          <div className="space-y-1.5">
            <Label htmlFor="location">Local</Label>
            <Input
              id="location"
              name="location"
              maxLength={300}
              placeholder="Rua, bairro, cidade ou ponto de referência"
            />
            <FieldError message={errors["location"]} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="occurredOn">Data (opcional)</Label>
            <Input id="occurredOn" name="occurredOn" type="date" max={today} />
            <FieldError message={errors["occurredOn"]} />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="photos">Fotos (até {MAX_PHOTOS}, 5 MB cada)</Label>
          <p className="text-sm text-muted-foreground">
            As fotos são vistas só por você e pela equipe. Dados de localização gravados no arquivo
            são removidos antes do envio.
          </p>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {files.map((file, index) => (
              <div key={`${file.name}-${index}`} className="relative aspect-square overflow-hidden rounded-xl border border-border">
                <img src={previews[index]} alt={`Foto ${index + 1}: ${file.name}`} className="size-full object-cover" />
                <button
                  type="button"
                  aria-label={`Remover foto ${index + 1}`}
                  className="absolute right-1 top-1 flex size-7 items-center justify-center rounded-full bg-foreground/80 text-background"
                  onClick={() => setFiles(files.filter((_, i) => i !== index))}
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            ))}
            {files.length < MAX_PHOTOS && (
              <label
                htmlFor="photos"
                className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-input text-center text-xs font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary"
              >
                <ImagePlus className="size-6" aria-hidden="true" />
                Adicionar
              </label>
            )}
          </div>
          <input
            id="photos"
            type="file"
            accept={PHOTO_TYPES.join(",")}
            multiple
            className="sr-only"
            onChange={(event) => {
              addFiles(event.target.files);
              event.target.value = "";
            }}
          />
        </div>

        <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={create.isPending}>
          {create.isPending ? "Enviando..." : "Registrar denúncia"}
        </Button>
      </form>
    </div>
  );
}

function FieldError({ message }: { message: string | undefined }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {message}
    </p>
  );
}
