import { z } from "zod";

const pointsSchema = z
  .number()
  .finite("Enter valid points.")
  .positive("Points must be greater than 0.")
  .max(999.99, "Points must be 999.99 or less.")
  .refine(
    (value) => Math.round(value * 100) === value * 100,
    "Use at most 2 decimal places.",
  );

export const choiceOptionSchema = z.object({
  id: z.string().min(1),
  text: z
    .string()
    .trim()
    .min(1, "Enter an option label.")
    .max(300, "Option must be 300 characters or fewer."),
});

export const multipleChoiceQuestionSchema = z
  .object({
    id: z.string().min(1),
    type: z.literal("CHOICE"),
    prompt: z
      .string()
      .trim()
      .min(1, "Enter a question prompt.")
      .max(2000, "Question prompt must be 2,000 characters or fewer."),
    points: pointsSchema,
    required: z.boolean(),
    options: z
      .array(choiceOptionSchema)
      .min(2, "Add at least 2 options.")
      .max(10, "Maximum 10 options per question."),
    correctOptionId: z.string().min(1, "Select the correct option."),
  })
  .superRefine((question, ctx) => {
    const optionIds = new Set(question.options.map((option) => option.id));
    if (optionIds.size !== question.options.length) {
      ctx.addIssue({
        code: "custom",
        message: "Option IDs must be unique.",
      });
    }
    if (!optionIds.has(question.correctOptionId)) {
      ctx.addIssue({
        code: "custom",
        message: "Select a valid correct option.",
      });
    }
  });

export const essayQuestionSchema = z.object({
  id: z.string().min(1),
  type: z.literal("ESSAY"),
  prompt: z
    .string()
    .trim()
    .min(1, "Enter a question prompt.")
    .max(2000, "Question prompt must be 2,000 characters or fewer."),
  points: pointsSchema,
  required: z.boolean(),
  answerGuide: z
    .string()
    .trim()
    .max(2000, "Answer guide must be 2,000 characters or fewer.")
    .nullable()
    .optional(),
});

export const quizQuestionSchema = z.discriminatedUnion("type", [
  multipleChoiceQuestionSchema,
  essayQuestionSchema,
]);

export type ChoiceOption = z.infer<typeof choiceOptionSchema>;
export type MultipleChoiceQuestion = z.infer<
  typeof multipleChoiceQuestionSchema
>;
export type EssayQuestion = z.infer<typeof essayQuestionSchema>;
export type QuizQuestion = z.infer<typeof quizQuestionSchema>;

export function calculateQuizMaxScore(
  questions: Pick<QuizQuestion, "points">[],
): number {
  const total = questions.reduce((sum, question) => sum + question.points, 0);
  return Math.round(total * 100) / 100;
}

export const createQuizSchema = z
  .object({
    classCode: z.string().trim().min(1, "Class is required."),
    meetingId: z.number().int().positive("Invalid meeting ID."),
    title: z
      .string()
      .trim()
      .min(1, "Enter a quiz title.")
      .max(150, "Title must be 150 characters or fewer."),
    description: z
      .string()
      .trim()
      .max(1000, "Description must be 1,000 characters or fewer.")
      .nullable()
      .optional(),
    timeLimit: z
      .number()
      .int("Time limit must be a whole number of minutes.")
      .min(1, "Time limit must be at least 1 minute.")
      .max(600, "Time limit must be 600 minutes or less.")
      .nullable()
      .optional(),
    questions: z
      .array(quizQuestionSchema)
      .min(1, "Add at least 1 question.")
      .max(100, "Maximum 100 questions per quiz."),
  })
  .superRefine((quiz, ctx) => {
    if (calculateQuizMaxScore(quiz.questions) > 999.99) {
      ctx.addIssue({
        code: "custom",
        message: "Total quiz points cannot exceed 999.99.",
      });
    }
  });

export const updateQuizSchema = createQuizSchema.extend({
  quizId: z.number().int().positive("Invalid quiz ID."),
});

export const deleteQuizSchema = z.object({
  classCode: z.string().trim().min(1, "Class is required."),
  meetingId: z.number().int().positive("Invalid meeting ID."),
  quizId: z.number().int().positive("Invalid quiz ID."),
});

export function parseQuizQuestions(raw: unknown): QuizQuestion[] {
  const parsed = z.array(quizQuestionSchema).safeParse(raw);
  return parsed.success ? parsed.data : [];
}

let fallbackCounter = 0;

export function createQuizId(prefix = "q"): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (uuid) return `${prefix}-${uuid}`;
  fallbackCounter += 1;
  return `${prefix}-${Date.now()}-${fallbackCounter}`;
}

export function createChoiceQuestion(
  idFactory: (prefix?: string) => string = createQuizId,
): MultipleChoiceQuestion {
  const option1 = idFactory("opt");
  const option2 = idFactory("opt");
  return {
    id: idFactory("q"),
    type: "CHOICE",
    prompt: "",
    points: 10,
    required: true,
    options: [
      { id: option1, text: "" },
      { id: option2, text: "" },
    ],
    correctOptionId: option1,
  };
}

export function createEssayQuestion(
  idFactory: (prefix?: string) => string = createQuizId,
): EssayQuestion {
  return {
    id: idFactory("q"),
    type: "ESSAY",
    prompt: "",
    points: 10,
    required: true,
    answerGuide: null,
  };
}
