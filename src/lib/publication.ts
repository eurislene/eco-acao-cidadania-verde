import { z } from "zod";

export const photoReviewSchema = z.object({
  noFaces: z.literal(true),
  noPlates: z.literal(true),
  noPersonalData: z.literal(true),
});

export const publicTextSchema = z.object({
  description: z.string().trim().max(4000),
  location: z.string().trim().max(300),
  reviewed: z.literal(true),
});
