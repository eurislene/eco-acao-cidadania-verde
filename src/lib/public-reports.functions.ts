import { createClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import type { Database } from "@/integrations/supabase/types";

const PAGE_SIZE = 12;

const input = z.object({
  category: z.string().max(40).optional(),
  status: z.enum(["recebida", "em_analise", "em_andamento", "resolvida", "arquivada"]).optional(),
  page: z.number().int().min(1).max(5000),
});

// Public, read-only. Runs as a visitor (publishable key): the database function behind it returns
// only the fields meant for everyone. Privileged storage signing happens only after that public
// function authorizes the photo paths; callers cannot supply paths or access the private originals.
export const listPublicReports = createServerFn({ method: "GET" })
  .inputValidator((data) => input.parse(data))
  .handler(async ({ data }) => {
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const supabase = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (request, init) => {
          const headers = new Headers(init?.headers);
          if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
            headers.delete("Authorization");
          }
          headers.set("apikey", key);
          return fetch(request, { ...init, headers });
        },
      },
    });

    const { data: rows, error } = await supabase.rpc("list_public_reports", {
      ...(data.category ? { _category: data.category } : {}),
      ...(data.status ? { _status: data.status } : {}),
      _limit: PAGE_SIZE + 1,
      _offset: (data.page - 1) * PAGE_SIZE,
    });
    if (error) {
      console.error("list_public_reports failed", error.message);
      throw new Error("Não foi possível carregar as denúncias.");
    }

    const page = rows.slice(0, PAGE_SIZE);
    const paths = [...new Set(page.flatMap((row) => row.photos.filter((path) => {
      const prefix = `${row.public_id}/`;
      const filename = path.slice(prefix.length);
      return path.startsWith(prefix) && /^[a-zA-Z0-9_-]+\.jpg$/.test(filename);
    })))];
    const links = new Map<string, string>();
    if (paths.length > 0) {
      // Authorization is the allowlist returned by list_public_reports, not caller input.
      // Never use this privileged client to read report tables or sign any other bucket.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: signed, error: signingError } = await supabaseAdmin.storage
        .from("report-photos-public")
        .createSignedUrls(paths, 15 * 60);
      if (signingError) throw new Error("Não foi possível carregar as fotos aprovadas.");
      for (const item of signed ?? []) {
        if (!item.path || !item.signedUrl || !paths.includes(item.path)) continue;
        // Keep only the path: the page adds the address the browser can reach.
        const url = new URL(item.signedUrl);
        links.set(item.path, url.pathname + url.search);
      }
    }

    return {
      hasMore: rows.length > PAGE_SIZE,
      reports: page.map((row) => ({
        id: row.public_id,
        category: row.category,
        status: row.status,
        registeredOn: row.registered_on,
        description: row.description,
        location: row.location,
        photos: row.photos.flatMap((path) => {
          const link = links.get(path);
          return link ? [link] : [];
        }),
      })),
    };
  });
