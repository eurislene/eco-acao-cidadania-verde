import { describe, expect, it } from "vitest";
import { photoReviewSchema, publicTextSchema } from "@/lib/publication";
import { reportSchema, MAX_PHOTOS, MAX_PHOTO_BYTES } from "@/lib/reports";

describe("Publication privacy review", () => {
  it.each(["noFaces", "noPlates", "noPersonalData"] as const)(
    "requires %s before publishing",
    (key) => {
      const review = { noFaces: true, noPlates: true, noPersonalData: true };
      expect(photoReviewSchema.safeParse(review).success).toBe(true);
      expect(photoReviewSchema.safeParse({ ...review, [key]: false }).success).toBe(false);
    },
  );
  it("requires reviewed public text and location", () => {
    expect(
      publicTextSchema.safeParse({
        description: "Lixo acumulado",
        location: "Centro",
        reviewed: false,
      }).success,
    ).toBe(false);
    expect(
      publicTextSchema.parse({
        description: " Lixo acumulado ",
        location: " Centro ",
        reviewed: true,
      }),
    ).toEqual({ description: "Lixo acumulado", location: "Centro", reviewed: true });
  });
  it("rejects invalid report categories", () => {
    const report = {
      category: "lixo",
      title: "Lixo acumulado",
      description: "Lixo acumulado no bairro.",
      location: "Centro",
      occurredOn: "",
    };
    expect(reportSchema.safeParse(report).success).toBe(true);
    expect(reportSchema.safeParse({ ...report, category: "inventada" }).success).toBe(false);
  });
  it("keeps the limit of 5 photos and 5 MB each", () => {
    expect(MAX_PHOTOS).toBe(5);
    expect(MAX_PHOTO_BYTES).toBe(5 * 1024 * 1024);
  });
});
