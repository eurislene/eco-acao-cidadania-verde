import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type ReportStatus = Database["public"]["Enums"]["report_status"];

export const STATUSES: { value: ReportStatus; label: string }[] = [
  { value: "recebida", label: "Recebida" },
  { value: "em_analise", label: "Em análise" },
  { value: "em_andamento", label: "Em andamento" },
  { value: "resolvida", label: "Resolvida" },
  { value: "arquivada", label: "Arquivada" },
];

export function isStatus(value: unknown): value is ReportStatus {
  return STATUSES.some((s) => s.value === value);
}

export function statusLabel(status: ReportStatus): string {
  return STATUSES.find((s) => s.value === status)?.label ?? status;
}

export const CATEGORIES = [
  { value: "desmatamento", label: "Desmatamento" },
  { value: "queimada", label: "Queimada" },
  { value: "lixo", label: "Descarte irregular de lixo" },
  { value: "agua", label: "Poluição da água" },
  { value: "ar", label: "Poluição do ar" },
  { value: "sonora", label: "Poluição sonora" },
  { value: "animais", label: "Maus-tratos a animais" },
  { value: "outro", label: "Outro" },
] as const;

export function categoryLabel(value: string): string {
  return CATEGORIES.find((c) => c.value === value)?.label ?? value;
}

export const MAX_PHOTOS = 5;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const PHOTO_BUCKET = "report-photos";
export const PUBLIC_PHOTO_BUCKET = "report-photos-public";

export const reportSchema = z.object({
  category: z.string().refine((v) => CATEGORIES.some((c) => c.value === v), "Escolha uma categoria"),
  title: z
    .string()
    .trim()
    .min(3, "Escreva um título com pelo menos 3 letras")
    .max(120, "O título pode ter até 120 caracteres"),
  description: z
    .string()
    .trim()
    .min(10, "Descreva o problema com pelo menos 10 caracteres")
    .max(4000, "A descrição pode ter até 4000 caracteres"),
  location: z
    .string()
    .trim()
    .min(3, "Informe onde o problema acontece")
    .max(300, "O local pode ter até 300 caracteres"),
  occurredOn: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Data inválida"),
});

export function normalizeProtocol(value: string): string {
  return value.trim().toUpperCase();
}

const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeStyle: "short" });
const dateOnly = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" });

export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso));
}

export function formatDate(iso: string): string {
  // Date-only values ("2026-12-02") are shown as written, without a timezone shift.
  return dateOnly.format(new Date(iso.length === 10 ? `${iso}T12:00:00` : iso));
}

export const myReportsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["reports", "mine", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reports")
        .select("id, protocol, category, title, location, status, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data;
    },
  });

export const reportDetailQuery = (protocol: string) =>
  queryOptions({
    queryKey: ["reports", "detail", protocol],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reports")
        .select(
          "*, report_updates(id, status, note, created_at), report_photos(id, path, public_path, created_at), profiles(full_name, phone)",
        )
        .eq("protocol", protocol)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;

      const rows = [...data.report_photos].sort((a, b) => a.created_at.localeCompare(b.created_at));
      const paths = rows.map((p) => p.path);
      let photos: { id: string; url: string; path: string; publicPath: string | null }[] = [];
      if (paths.length > 0) {
        const { data: signed } = await supabase.storage
          .from(PHOTO_BUCKET)
          .createSignedUrls(paths, 60 * 60);
        photos = rows.flatMap((p) => {
          const url = signed?.find((s) => s.path === p.path)?.signedUrl;
          return url ? [{ id: p.id, url, path: p.path, publicPath: p.public_path }] : [];
        });
      }
      const updates = [...data.report_updates].sort((a, b) =>
        a.created_at.localeCompare(b.created_at),
      );
      return {
        id: data.id,
        protocol: data.protocol,
        category: data.category,
        title: data.title,
        description: data.description,
        location: data.location,
        occurredOn: data.occurred_on,
        status: data.status,
        adminResponse: data.admin_response,
        publicId: data.public_id,
        isPublic: data.is_public,
        publicDescription: data.public_description,
        publicLocation: data.public_location,
        createdAt: data.created_at,
        author: data.profiles ? { name: data.profiles.full_name, phone: data.profiles.phone } : null,
        updates,
        photos,
        photoCount: paths.length,
      };
    },
  });

export const adminReportsQuery = () =>
  queryOptions({
    queryKey: ["reports", "admin", "list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reports")
        .select("id, protocol, category, title, location, status, created_at, profiles(full_name)")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data;
    },
  });

export const adminCountsQuery = () =>
  queryOptions({
    queryKey: ["reports", "admin", "counts"],
    queryFn: async () => {
      const entries = await Promise.all(
        STATUSES.map(async (s) => {
          const { count, error } = await supabase
            .from("reports")
            .select("id", { count: "exact", head: true })
            .eq("status", s.value);
          if (error) throw error;
          return [s.value, count ?? 0] as const;
        }),
      );
      return Object.fromEntries(entries) as Record<ReportStatus, number>;
    },
  });
