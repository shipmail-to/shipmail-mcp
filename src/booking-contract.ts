import { z } from "zod/v4";

export const bookingAnswerSchema = z.object({
  question_id: z
    .string()
    .min(1)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, "Invalid question id."),
  label: z.string().max(120),
  value: z.string().max(2_000),
});

export const bookingReminderOffsetsSchema = z
  .array(z.number().int().min(5).max(10_080))
  .max(3)
  .refine(
    (offsets) => new Set(offsets).size === offsets.length,
    "Reminder times must be distinct.",
  );
