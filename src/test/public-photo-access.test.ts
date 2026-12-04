import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), sign: vi.fn(), bucket: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    inputValidator: (validate: (value: unknown) => unknown) => ({
      handler: (handler: (args: { data: unknown }) => unknown) => (args: { data: unknown }) =>
        handler({ data: validate(args.data) }),
    }),
  }),
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: mocks.rpc }) }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { storage: { from: mocks.bucket } },
}));

import { listPublicReports } from "@/lib/public-reports.functions";

const reportId = "11111111-1111-4111-8111-111111111111";
const approvedPath = `${reportId}/approved.jpg`;
function row(photos: string[]) {
  return {
    public_id: reportId,
    category: "lixo",
    status: "recebida",
    registered_on: "2026-12-04",
    description: "Texto aprovado",
    location: "Bairro",
    photos,
  };
}

describe("Public photo access", () => {
  it("passes category and status filters to the public query", async () => {
    mocks.rpc.mockResolvedValue({ data: [], error: null });
    await listPublicReports({ data: { page: 2, category: "lixo", status: "resolvida" } });
    expect(mocks.rpc).toHaveBeenCalledWith("list_public_reports", {
      _category: "lixo",
      _status: "resolvida",
      _limit: 13,
      _offset: 12,
    });
  });
  it("never returns reporter identity, protocol or internal location", async () => {
    mocks.rpc.mockResolvedValue({
      data: [
        {
          ...row([]),
          user_id: "private-user",
          full_name: "Private name",
          phone: "private-phone",
          email: "private-email",
          protocol: "ECO-private",
          private_location: "Private street",
        },
      ],
      error: null,
    });
    const result = await listPublicReports({ data: { page: 1 } });
    expect(result.reports[0]).toEqual({
      id: reportId,
      category: "lixo",
      status: "recebida",
      registeredOn: "2026-12-04",
      description: "Texto aprovado",
      location: "Bairro",
      photos: [],
    });
  });
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.bucket.mockReturnValue({ createSignedUrls: mocks.sign });
    mocks.sign.mockResolvedValue({
      data: [
        {
          path: approvedPath,
          signedUrl: `https://storage.example/storage/v1/object/sign/report-photos-public/${approvedPath}?token=example`,
        },
      ],
      error: null,
    });
  });

  it("signs only approved same-report copies for 15 minutes", async () => {
    mocks.rpc.mockResolvedValue({ data: [row([approvedPath])], error: null });
    const result = await listPublicReports({ data: { page: 1 } });
    expect(mocks.bucket).toHaveBeenCalledWith("report-photos-public");
    expect(mocks.sign).toHaveBeenCalledWith([approvedPath], 900);
    expect(result.reports[0]?.photos).toEqual([
      `/storage/v1/object/sign/report-photos-public/${approvedPath}?token=example`,
    ]);
  });

  it("does not sign unapproved paths supplied by the caller", async () => {
    mocks.rpc.mockResolvedValue({ data: [row([])], error: null });
    const data = { page: 1, photos: [approvedPath] };
    const result = await listPublicReports({ data });
    expect(mocks.sign).not.toHaveBeenCalled();
    expect(result.reports[0]?.photos).toEqual([]);
  });

  it("rejects originals, other reports and traversal paths", async () => {
    mocks.rpc.mockResolvedValue({
      data: [
        row([
          "user-id/private-report/original.jpg",
          "other-report/photo.jpg",
          `${reportId}/../private.jpg`,
          `${reportId}/nested/photo.jpg`,
        ]),
      ],
      error: null,
    });
    await listPublicReports({ data: { page: 1 } });
    expect(mocks.sign).not.toHaveBeenCalled();
  });

  it("never signs when the public authorization query fails", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "denied" } });
    await expect(listPublicReports({ data: { page: 1 } })).rejects.toThrow();
    expect(mocks.sign).not.toHaveBeenCalled();
  });
});
