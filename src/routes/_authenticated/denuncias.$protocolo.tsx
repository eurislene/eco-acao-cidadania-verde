import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, CalendarDays, Eye, EyeOff, MapPin, Tag, UserRound } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { RouteError } from "@/components/route-states";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toCleanJpeg } from "@/lib/images";
import { photoReviewSchema, publicTextSchema } from "@/lib/publication";
import {
  categoryLabel,
  formatDate,
  formatDateTime,
  isStatus,
  normalizeProtocol,
  PHOTO_BUCKET,
  PUBLIC_PHOTO_BUCKET,
  reportDetailQuery,
  STATUSES,
  statusLabel,
  type ReportStatus,
} from "@/lib/reports";

export const Route = createFileRoute("/_authenticated/denuncias/$protocolo")({
  loader: async ({ context, params }) => {
    const report = await context.queryClient.ensureQueryData(
      reportDetailQuery(normalizeProtocol(params.protocolo)),
    );
    if (!report) throw notFound();
  },
  head: ({ params }) => ({
    meta: [
      { title: `Protocolo ${normalizeProtocol(params.protocolo)} — EcoAção` },
      { name: "description", content: "Acompanhe a situação desta denúncia ambiental." },
      { property: "og:title", content: "Acompanhar denúncia — EcoAção" },
      { property: "og:description", content: "Acompanhe a situação desta denúncia ambiental." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  errorComponent: RouteError,
  notFoundComponent: ProtocolNotFound,
  component: ReportDetail,
});

function ProtocolNotFound() {
  const { protocolo } = Route.useParams();
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-2xl font-bold">Protocolo não encontrado</h1>
      <p className="mt-2 text-muted-foreground">
        Não há denúncia sua com o protocolo <strong>{normalizeProtocol(protocolo)}</strong>. Confira
        o número e tente de novo.
      </p>
      <Button asChild className="mt-6">
        <Link to="/consulta">Consultar outro protocolo</Link>
      </Button>
    </div>
  );
}

function ReportDetail() {
  const { protocolo } = Route.useParams();
  const { isAdmin } = Route.useRouteContext();
  const { data: report } = useSuspenseQuery(reportDetailQuery(normalizeProtocol(protocolo)));
  if (!report) return <ProtocolNotFound />;

  return (
    <div>
      <Link
        to={isAdmin ? "/admin" : "/denuncias"}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Voltar
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span className="font-display text-lg font-bold text-primary">{report.protocol}</span>
        <StatusBadge status={report.status} />
      </div>
      <h1 className="mt-2 text-3xl font-bold text-balance sm:text-4xl">{report.title}</h1>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <section className="rounded-3xl border border-border bg-card p-6">
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <Info icon={Tag} label="Categoria" value={categoryLabel(report.category)} />
              <Info icon={MapPin} label="Local" value={report.location} />
              <Info
                icon={CalendarDays}
                label="Registrada em"
                value={formatDateTime(report.createdAt)}
              />
              {report.occurredOn && (
                <Info
                  icon={CalendarDays}
                  label="Data da ocorrência"
                  value={formatDate(report.occurredOn)}
                />
              )}
              {isAdmin && report.author && (
                <Info
                  icon={UserRound}
                  label="Registrada por"
                  value={
                    [report.author.name, report.author.phone].filter(Boolean).join(" · ") || "—"
                  }
                />
              )}
            </dl>
            <h2 className="mt-6 text-lg font-bold">Descrição</h2>
            <p className="mt-2 whitespace-pre-wrap text-muted-foreground">{report.description}</p>
          </section>

          <section className="rounded-3xl border border-border bg-card p-6">
            <h2 className="text-lg font-bold">Fotos</h2>
            {isAdmin && report.photoCount > 0 && (
              <p className="mt-2 text-sm text-muted-foreground">
                Publique somente fotos sem rostos, placas de veículos, documentos ou qualquer dado
                que identifique uma pessoa.
              </p>
            )}
            {report.photoCount === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">Nenhuma foto enviada.</p>
            ) : (
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {report.photos.map((photo, index) => (
                  <li key={photo.id}>
                    <a
                      href={photo.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block aspect-square overflow-hidden rounded-xl border border-border bg-muted"
                    >
                      <img
                        src={photo.url}
                        alt={`Foto ${index + 1} da denúncia`}
                        loading="lazy"
                        className="size-full object-cover transition-transform hover:scale-105"
                      />
                    </a>
                    {isAdmin && <PhotoPublication photo={photo} publicId={report.publicId} />}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-6">
          {isAdmin && (
            <AdminPanel
              key={`${report.status}-${report.adminResponse}`}
              reportId={report.id}
              status={report.status}
              response={report.adminResponse}
            />
          )}

          {isAdmin && (
            <PublicationPanel
              key={`${report.isPublic}-${report.publicDescription}-${report.publicLocation}`}
              reportId={report.id}
              isPublic={report.isPublic}
              publicDescription={report.publicDescription}
              publicLocation={report.publicLocation}
              originalDescription={report.description}
            />
          )}

          <section className="rounded-3xl border border-border bg-card p-6">
            <h2 className="text-lg font-bold">Andamento</h2>
            <ol className="mt-5 space-y-5 border-l-2 border-border pl-5">
              {report.updates.map((update, index) => (
                <li key={update.id} className="relative">
                  <span
                    className={`absolute -left-[1.72rem] top-1 size-3 rounded-full ${
                      index === report.updates.length - 1 ? "bg-primary" : "bg-border"
                    }`}
                    aria-hidden="true"
                  />
                  <p className="font-semibold">{statusLabel(update.status)}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(update.created_at)}
                  </p>
                  {update.note && (
                    <p className="mt-1.5 whitespace-pre-wrap text-sm text-muted-foreground">
                      {update.note}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}

function Info({ icon: Icon, label, value }: { icon: typeof Tag; label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
      <div className="min-w-0">
        <dt className="text-muted-foreground">{label}</dt>
        <dd className="font-medium break-words">{value}</dd>
      </div>
    </div>
  );
}

function AdminPanel({
  reportId,
  status,
  response,
}: {
  reportId: string;
  status: ReportStatus;
  response: string;
}) {
  const queryClient = useQueryClient();
  const [nextStatus, setNextStatus] = useState<ReportStatus>(status);
  const [nextResponse, setNextResponse] = useState(response);

  const save = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase
        .from("reports")
        .update({ status: nextStatus, admin_response: nextResponse.trim() })
        .eq("id", reportId)
        .select("id");
      if (error) throw error;
      if (data.length === 0) throw new Error("Sem permissão");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["reports"] });
      toast.success("Denúncia atualizada.");
    },
    onError: () => toast.error("Não foi possível salvar a atualização."),
  });

  const unchanged = nextStatus === status && nextResponse.trim() === response;

  return (
    <section className="rounded-3xl border-2 border-primary/30 bg-secondary/50 p-6">
      <h2 className="text-lg font-bold">Gerenciar denúncia</h2>
      <div className="mt-4 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="admin-status">Situação</Label>
          <Select
            value={nextStatus}
            onValueChange={(value) => {
              if (isStatus(value)) setNextStatus(value);
            }}
          >
            <SelectTrigger id="admin-status" className="w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUSES.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="admin-response">Resposta para quem denunciou</Label>
          <Textarea
            id="admin-response"
            rows={4}
            maxLength={2000}
            className="bg-card"
            value={nextResponse}
            onChange={(event) => setNextResponse(event.target.value)}
            placeholder="Explique o que foi feito ou o próximo passo."
          />
        </div>
        <Button
          className="w-full"
          disabled={unchanged || save.isPending}
          onClick={() => save.mutate()}
        >
          {save.isPending ? "Salvando..." : "Salvar atualização"}
        </Button>
      </div>
    </section>
  );
}

function PhotoPublication({
  photo,
  publicId,
}: {
  photo: { id: string; path: string; publicPath: string | null; url: string };
  publicId: string;
}) {
  const queryClient = useQueryClient();
  const [reviewOpen, setReviewOpen] = useState(false);
  const [review, setReview] = useState({ noFaces: false, noPlates: false, noPersonalData: false });

  const toggle = useMutation({
    mutationFn: async () => {
      if (photo.publicPath) {
        const { data, error } = await supabase
          .from("report_photos")
          .update({ public_path: null })
          .eq("id", photo.id)
          .select("id");
        if (error) throw error;
        if (data.length === 0) throw new Error("Sem permissão");
        await supabase.storage.from(PUBLIC_PHOTO_BUCKET).remove([photo.publicPath]);
        return false;
      }
      photoReviewSchema.parse(review);
      // The published copy is a fresh image (no embedded data) stored away from the reporter's folder.
      const original = await supabase.storage.from(PHOTO_BUCKET).download(photo.path);
      if (original.error) throw original.error;
      const clean = await toCleanJpeg(original.data);
      const publicPath = `${publicId}/${crypto.randomUUID()}.jpg`;
      const upload = await supabase.storage
        .from(PUBLIC_PHOTO_BUCKET)
        .upload(publicPath, clean, { contentType: "image/jpeg" });
      if (upload.error) throw upload.error;
      const { data, error } = await supabase
        .from("report_photos")
        .update({ public_path: publicPath })
        .eq("id", photo.id)
        .select("id");
      if (error || data.length === 0) {
        await supabase.storage.from(PUBLIC_PHOTO_BUCKET).remove([publicPath]);
        throw error ?? new Error("Sem permissão");
      }
      return true;
    },
    onSuccess: async (published) => {
      setReviewOpen(false);
      setReview({ noFaces: false, noPlates: false, noPersonalData: false });
      await queryClient.invalidateQueries({ queryKey: ["reports"] });
      await queryClient.invalidateQueries({ queryKey: ["public-reports"] });
      toast.success(
        published ? "Foto publicada na consulta pública." : "Foto retirada da consulta pública.",
      );
    },
    onError: () => toast.error("Não foi possível alterar a publicação da foto."),
  });

  return (
    <>
      <Button
        variant={photo.publicPath ? "outline" : "secondary"}
        size="sm"
        className="mt-2 w-full"
        disabled={toggle.isPending}
        onClick={() => (photo.publicPath ? toggle.mutate() : setReviewOpen(true))}
      >
        {photo.publicPath ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        {toggle.isPending
          ? "Aguarde..."
          : photo.publicPath
            ? "Retirar do público"
            : "Publicar foto"}
      </Button>
      <AlertDialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <AlertDialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>Revisar foto para publicação</AlertDialogTitle>
            <AlertDialogDescription>
              Confirme a revisão antes de disponibilizar esta foto a visitantes.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <a
            href={photo.url}
            target="_blank"
            rel="noreferrer"
            aria-label="Abrir foto original para revisão"
          >
            <img src={photo.url} alt="Foto em revisão" className="max-h-72 w-full object-contain" />
          </a>
          <div className="space-y-3">
            {(
              [
                ["noFaces", "Não há rostos identificáveis."],
                ["noPlates", "Não há placas de veículos identificáveis."],
                ["noPersonalData", "Não há documentos, nomes ou outros dados pessoais."],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-start gap-3 text-sm">
                <Checkbox
                  checked={review[key]}
                  onCheckedChange={(checked) =>
                    setReview((current) => ({ ...current, [key]: checked === true }))
                  }
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={toggle.isPending}>Cancelar</AlertDialogCancel>
            <Button
              disabled={!photoReviewSchema.safeParse(review).success || toggle.isPending}
              onClick={() => toggle.mutate()}
            >
              <Eye aria-hidden="true" />
              {toggle.isPending ? "Publicando..." : "Confirmar publicação"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function PublicationPanel({
  reportId,
  isPublic,
  publicDescription,
  publicLocation,
  originalDescription,
}: {
  reportId: string;
  isPublic: boolean;
  publicDescription: string;
  publicLocation: string;
  originalDescription: string;
}) {
  const queryClient = useQueryClient();
  const [visible, setVisible] = useState(isPublic);
  const [text, setText] = useState(publicDescription);
  const [place, setPlace] = useState(publicLocation);
  const [reviewed, setReviewed] = useState(false);
  const needsReview =
    (text.trim() !== publicDescription || place.trim() !== publicLocation) &&
    Boolean(text.trim() || place.trim());

  const save = useMutation({
    mutationFn: async () => {
      if (needsReview) publicTextSchema.parse({ description: text, location: place, reviewed });
      const { data, error } = await supabase
        .from("reports")
        .update({
          is_public: visible,
          public_description: text.trim(),
          public_location: place.trim(),
        })
        .eq("id", reportId)
        .select("id");
      if (error) throw error;
      if (data.length === 0) throw new Error("Sem permissão");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["reports"] });
      await queryClient.invalidateQueries({ queryKey: ["public-reports"] });
      toast.success("Consulta pública atualizada.");
    },
    onError: () => toast.error("Não foi possível salvar a publicação."),
  });

  const unchanged =
    visible === isPublic && text.trim() === publicDescription && place.trim() === publicLocation;

  return (
    <section className="rounded-3xl border border-border bg-card p-6">
      <h2 className="text-lg font-bold">Consulta pública</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Visitantes veem categoria, data e situação. Descrição e local só aparecem se você preencher
        abaixo. Nome, telefone, e-mail e protocolo nunca são exibidos.
      </p>
      <div className="mt-4 space-y-4">
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-muted px-4 py-3">
          <Label htmlFor="public-visible">Mostrar na consulta pública</Label>
          <Switch id="public-visible" checked={visible} onCheckedChange={setVisible} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="public-description">Descrição pública</Label>
          <Textarea
            id="public-description"
            rows={5}
            maxLength={4000}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setReviewed(false);
            }}
            placeholder="Texto sem nomes, telefones, endereços exatos ou outros dados pessoais."
          />
          <Button
            variant="link"
            className="h-auto whitespace-normal px-0 text-left"
            onClick={() => {
              setText(originalDescription);
              setReviewed(false);
            }}
          >
            Copiar a descrição original para revisar
          </Button>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="public-location">Local público</Label>
          <Input
            id="public-location"
            maxLength={300}
            value={place}
            onChange={(event) => {
              setPlace(event.target.value);
              setReviewed(false);
            }}
            placeholder="Ex.: Bairro Centro — sem número ou endereço exato"
          />
        </div>
        {needsReview && (
          <label className="flex items-start gap-3 text-sm">
            <Checkbox
              checked={reviewed}
              onCheckedChange={(checked) => setReviewed(checked === true)}
            />
            <span>
              Revisei o texto e o local: não há dados pessoais, endereço exato ou coordenadas que
              exponham alguém.
            </span>
          </label>
        )}
        <Button
          className="w-full"
          disabled={unchanged || save.isPending || (needsReview && !reviewed)}
          onClick={() => save.mutate()}
        >
          {save.isPending ? "Salvando..." : "Salvar publicação"}
        </Button>
      </div>
    </section>
  );
}
