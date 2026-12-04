<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- UI copy is Brazilian Portuguese; routes use Portuguese paths. Why: the audience is Brazilian citizens.
- App data is read and written from the browser Supabase client under RLS; query options live in `src/lib/reports.ts`. Why: every rule is enforced in the database, so no server function duplicates it.
- Signed-in pages live under `src/routes/_authenticated/` (client-only gate that puts `user` and `isAdmin` in route context). Why: the session is browser-only.
- Admin rights come from `public.user_roles` via `has_role()`; `public.admin_emails` lists emails promoted on email confirmation. Never grant admin from client code or profile fields. Why: prevents privilege escalation.
- Report protocol, initial status and history rows are set by database triggers, never by the client. Why: users must not forge them.
- Photos go to the private `report-photos` bucket at `<user id>/<report id>/<file>` and are shown through signed URLs. Why: only the author and admins may see them.
- Colors and fonts are tokens in `src/styles.css`; components use tokens only. Why: one visual system.
- Visitors read reports only through the `list_public_reports` database function (called by `src/lib/public-reports.functions.ts` with the publishable key); never grant `anon` access to tables. Why: the function returns only fields safe for everyone, with no link to the reporter.
- Public text and location are separate admin-filled fields; published photos are re-encoded copies in the `report-photos-public` bucket under `<report public id>/`, served by signed URLs. Why: originals sit under the reporter's user id and may carry EXIF.
- Every photo is re-encoded with `toCleanJpeg` before any upload. Why: strips embedded location and camera data.
- Direct reads of published photo storage are admin-only; the public server handler signs only same-report JPEG paths authorized by `list_public_reports`, for 15 minutes, using a dynamically imported privileged client. Why: preserve approved public viewing without allowing bucket-wide downloads or signing caller-supplied paths.
- Submission triggers lock the profile row for reports and the report row for photo inserts before counting limits, and validate category, date and photo paths. Why: concurrent requests must not bypass the same database limits as sequential requests.
- Publication review schemas live in `src/lib/publication.ts`; admin controls require explicit visual and text privacy review before publishing. Why: keep manual approval deliberate without claiming automated face or plate detection.
