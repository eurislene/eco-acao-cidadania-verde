// @vitest-environment node
// Live database regression tests: every fixture transaction is rolled back.
import postgres, { type TransactionSql } from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

const url = process.env["SUPABASE_DB_URL"];
const sql = url ? postgres(url, { max: 1, connect_timeout: 10, debug: false }) : undefined;
afterAll(async () => {
  if (sql) await sql.end({ timeout: 2 });
});
const rollback = new Error("rollback test fixtures");

async function transaction(check: (tx: TransactionSql, userId: string) => Promise<void>) {
  if (!sql) throw new Error("Database test connection unavailable");
  try {
    await sql.begin(async (tx) => {
      const [profile] = await tx<{ id: string }[]>`
        SELECT id FROM public.profiles p
        WHERE NOT EXISTS (SELECT 1 FROM public.reports r WHERE r.user_id = p.id AND r.created_at > now() - interval '1 day')
        LIMIT 1`;
      if (!profile) throw new Error("No isolated fixture owner available");
      await check(tx, profile.id);
      throw rollback;
    });
  } catch (error) {
    if (error !== rollback) throw error;
  }
}

function insert(tx: TransactionSql, userId: string, category = "lixo") {
  return tx<{ id: string; public_id: string; protocol: string; status: string }[]>`
    INSERT INTO public.reports (user_id, protocol, category, title, description, location)
    VALUES (${userId}, '', ${category}, 'Teste temporário', 'Registro temporário de teste.', 'Local interno privado')
    RETURNING id, public_id, protocol, status`;
}

describe.skipIf(!sql)("Live report security rules", () => {
  it(
    "allows 5 reports per hour and rejects the sixth",
    () =>
      transaction(async (tx, userId) => {
        for (let i = 0; i < 5; i++) await insert(tx, userId);
        await expect(tx.savepoint((sp) => insert(sp, userId))).rejects.toThrow(
          "report_rate_limit_hour",
        );
      }),
    30000,
  );

  it(
    "allows 20 per day and rejects the twenty-first outside the hourly window",
    () =>
      transaction(async (tx, userId) => {
        // Replay the installed trigger unchanged against temporary fixture tables. This lets
        // historical timestamps be tested without disabling any application trigger.
        await tx`CREATE TEMP TABLE fixture_reports (LIKE public.reports INCLUDING DEFAULTS INCLUDING CONSTRAINTS) ON COMMIT DROP`;
        await tx`CREATE TEMP TABLE fixture_profiles (id uuid PRIMARY KEY) ON COMMIT DROP`;
        await tx`INSERT INTO fixture_profiles (id) VALUES (${userId})`;
        for (let i = 0; i < 19; i++) {
          await tx`INSERT INTO fixture_reports (user_id, protocol, category, title, description, location, created_at)
        VALUES (${userId}, ${`TEST-${randomUUID()}`}, 'lixo', 'Teste temporário', 'Registro temporário de teste.', 'Centro', now() - interval '2 hours')`;
        }
        const [definition] = await tx<
          { body: string }[]
        >`SELECT pg_get_functiondef('public.reports_before_insert()'::regprocedure) AS body`;
        if (!definition) throw new Error("Missing installed trigger");
        const fixtureTrigger = definition.body
          .replaceAll("public.reports", "pg_temp.fixture_reports")
          .replaceAll("public.profiles", "pg_temp.fixture_profiles");
        await tx.unsafe(fixtureTrigger);
        await tx`CREATE TRIGGER fixture_insert BEFORE INSERT ON fixture_reports FOR EACH ROW EXECUTE FUNCTION pg_temp.fixture_reports_before_insert()`;
        const add = (
          sp: TransactionSql,
        ) => sp`INSERT INTO fixture_reports (user_id, protocol, category, title, description, location)
      VALUES (${userId}, '', 'lixo', 'Teste temporário', 'Registro temporário de teste.', 'Centro')`;
        await add(tx);
        await expect(tx.savepoint(add)).rejects.toThrow("report_rate_limit_day");
      }),
    30000,
  );

  it(
    "allows 5 photos and rejects the sixth",
    () =>
      transaction(async (tx, userId) => {
        const [report] = await insert(tx, userId);
        if (!report) throw new Error("Missing fixture report");
        const add = (
          sp: TransactionSql,
        ) => sp`INSERT INTO public.report_photos (report_id, user_id, path)
      VALUES (${report.id}, ${userId}, ${`${userId}/${report.id}/${randomUUID()}.jpg`})`;
        for (let i = 0; i < 5; i++) await add(tx);
        await expect(tx.savepoint(add)).rejects.toThrow("report_photo_limit");
      }),
    30000,
  );

  it("rejects invalid category and future dates even outside the form", () =>
    transaction(async (tx, userId) => {
      await expect(tx.savepoint((sp) => insert(sp, userId, "inventada"))).rejects.toThrow(
        "invalid_report_category",
      );
      await expect(
        tx.savepoint(
          (
            sp,
          ) => sp`INSERT INTO public.reports (user_id, protocol, category, title, description, location, occurred_on)
      VALUES (${userId}, '', 'lixo', 'Teste temporário', 'Registro temporário de teste.', 'Centro', current_date + 2)`,
        ),
      ).rejects.toThrow("invalid_report_date");
    }));
});
