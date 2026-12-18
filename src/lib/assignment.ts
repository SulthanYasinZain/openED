import { z } from "zod";

export const createAssignmentSchema = z.object({
  classCode: z.string().trim().min(1, "Class is required."),
  meetingId: z.number().int().positive("Invalid meeting ID."),
  title: z
    .string()
    .trim()
    .min(1, "Enter an assignment title.")
    .max(150, "Title must be 150 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(1000, "Description must be 1,000 characters or fewer.")
    .nullable()
    .optional(),
  instructions: z
    .string()
    .trim()
    .max(10000, "Instructions must be 10,000 characters or fewer.")
    .nullable()
    .optional(),
  dueDate: z.string().datetime().nullable().optional(),
  maxScore: z
    .number()
    .finite("Enter a valid max score.")
    .positive("Max score must be greater than 0.")
    .max(999.99, "Max score must be 999.99 or less.")
    .refine(
      (value) => Math.round(value * 100) === value * 100,
      "Use at most 2 decimal places.",
    ),
});

export const updateAssignmentSchema = createAssignmentSchema.extend({
  homeworkId: z.number().int().positive("Invalid assignment ID."),
});

export const deleteAssignmentSchema = z.object({
  classCode: z.string().trim().min(1, "Class is required."),
  meetingId: z.number().int().positive("Invalid meeting ID."),
  homeworkId: z.number().int().positive("Invalid assignment ID."),
});

export type AssignmentDueStatus = "OPEN" | "PAST_DUE" | "NO_DUE_DATE";

export function resolveAssignmentStatus(
  dueDate: string | null,
  now: Date = new Date(),
): AssignmentDueStatus {
  if (!dueDate) return "NO_DUE_DATE";
  const parsed = new Date(dueDate);
  if (Number.isNaN(parsed.getTime())) return "NO_DUE_DATE";
  return parsed.getTime() < now.getTime() ? "PAST_DUE" : "OPEN";
}
