import { revalidatePath } from "next/cache";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { checkSession } from "@/lib/session";
import { createQuizAction, deleteQuizAction, updateQuizAction } from "./quiz";

jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("@/lib/session", () => ({ checkSession: jest.fn() }));
jest.mock("@/lib/audit", () => ({ logAudit: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    classMeeting: { findFirst: jest.fn() },
    quiz: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    quizAttempt: { updateMany: jest.fn() },
    $transaction: jest.fn(),
  },
}));

const choiceQuestion = {
  id: "q-1",
  type: "CHOICE" as const,
  prompt: "What does PWM control?",
  points: 10,
  required: true,
  options: [
    { id: "o-1", text: "Motor speed" },
    { id: "o-2", text: "Screen brightness only" },
  ],
  correctOptionId: "o-1",
};

const essayQuestion = {
  id: "q-2",
  type: "ESSAY" as const,
  prompt: "Explain PID proportional gain.",
  points: 20,
  required: true,
  answerGuide: "Scales output proportionally to current error.",
};

const createInput = {
  classCode: " ABC123 ",
  meetingId: 7,
  title: " Week 1 Quiz ",
  description: " Check understanding ",
  timeLimit: 25,
  questions: [choiceQuestion, essayQuestion],
};

const updateInput = {
  ...createInput,
  quizId: 12,
  title: " Week 1 Quiz Revised ",
  questions: [choiceQuestion],
};

beforeEach(() => {
  jest.resetAllMocks();
  (prisma.$transaction as jest.Mock).mockImplementation(
    async (fn: (tx: typeof prisma) => unknown) => fn(prisma),
  );
  (prisma.classMeeting.findFirst as jest.Mock).mockResolvedValue({
    id: 7,
    topic: "Control Loops",
  });
  (prisma.quiz.create as jest.Mock).mockResolvedValue({ id: 12 });
  (prisma.quiz.findFirst as jest.Mock).mockResolvedValue({
    id: 12,
    title: "Week 1 Quiz",
    description: "Check understanding",
    timeLimit: 25,
    maxScore: "30.00",
    questions: [choiceQuestion, essayQuestion],
  });
});

it.each([
  [{ classCode: " " }, "Class is required."],
  [{ meetingId: 0 }, "Invalid meeting ID."],
  [{ title: " " }, "Enter a quiz title."],
  [{ timeLimit: 0 }, "Time limit must be at least 1 minute."],
  [{ questions: [] }, "Add at least 1 question."],
  [
    {
      questions: [
        {
          ...choiceQuestion,
          options: [{ id: "o-1", text: "Only one" }],
        },
      ],
    },
    "Add at least 2 options.",
  ],
  [
    {
      questions: [
        {
          ...choiceQuestion,
          correctOptionId: "missing-option",
        },
      ],
    },
    "Select a valid correct option.",
  ],
])("validates quiz input %j", async (overrides, error) => {
  expect(await createQuizAction({ ...createInput, ...overrides })).toEqual({
    error,
  });
  expect(prisma.quiz.create).not.toHaveBeenCalled();
});

it("rejects creating a quiz when total points exceed 999.99", async () => {
  expect(
    await createQuizAction({
      ...createInput,
      questions: [
        { ...essayQuestion, points: 600 },
        { ...choiceQuestion, points: 500 },
      ],
    }),
  ).toEqual({ error: "Total quiz points cannot exceed 999.99." });
  expect(prisma.quiz.create).not.toHaveBeenCalled();
});

it("creates a quiz with computed maxScore, logs audit, and revalidates", async () => {
  expect(await createQuizAction(createInput)).toEqual({
    success: true,
    id: 12,
  });
  expect(checkSession).toHaveBeenCalledWith("ADMIN");
  expect(prisma.quiz.create).toHaveBeenCalledWith({
    data: {
      meetingId: 7,
      title: "Week 1 Quiz",
      description: "Check understanding",
      timeLimit: 25,
      maxScore: 30,
      questions: [choiceQuestion, essayQuestion],
    },
  });
  expect(logAudit).toHaveBeenCalledWith(
    expect.objectContaining({
      action: "CREATE",
      entityType: "Quiz",
      entityId: 12,
    }),
  );
  expect(revalidatePath).toHaveBeenCalledWith("/dashboard/class/ABC123");
  expect(revalidatePath).toHaveBeenCalledWith(
    "/dashboard/class/ABC123/meeting/7/quizzes",
  );
});

it("updates a quiz, recalculates maxScore, and records diff metadata", async () => {
  expect(await updateQuizAction(updateInput)).toEqual({ success: true });
  expect(prisma.quiz.update).toHaveBeenCalledWith({
    where: { id: 12 },
    data: {
      title: "Week 1 Quiz Revised",
      description: "Check understanding",
      timeLimit: 25,
      maxScore: 10,
      questions: [choiceQuestion],
    },
  });
  expect(logAudit).toHaveBeenCalledWith(
    expect.objectContaining({
      action: "UPDATE",
      entityType: "Quiz",
      entityId: 12,
      metadata: {
        changes: [
          {
            field: "title",
            previous: "Week 1 Quiz",
            next: "Week 1 Quiz Revised",
          },
          { field: "maxScore", previous: "30", next: "10" },
          {
            field: "questions",
            previous: "2 questions",
            next: "1 questions",
          },
        ],
      },
    }),
  );
  expect(revalidatePath).toHaveBeenCalledWith(
    "/dashboard/class/ABC123/meeting/7/quizzes/12/edit",
  );
});

it("soft-deletes a quiz and its attempts", async () => {
  expect(
    await deleteQuizAction({
      classCode: "ABC123",
      meetingId: 7,
      quizId: 12,
    }),
  ).toEqual({ success: true });
  expect(prisma.quiz.update).toHaveBeenCalledWith({
    where: { id: 12 },
    data: { isDeleted: true },
  });
  expect(prisma.quizAttempt.updateMany).toHaveBeenCalledWith({
    where: { quizId: 12, isDeleted: false },
    data: { isDeleted: true },
  });
  expect(logAudit).toHaveBeenCalledWith(
    expect.objectContaining({
      action: "DELETE",
      entityType: "Quiz",
      entityId: 12,
    }),
  );
});

it("guards all quiz actions with admin access", async () => {
  (checkSession as jest.Mock).mockRejectedValue(new Error("denied"));
  await expect(createQuizAction(createInput)).rejects.toThrow("denied");
  await expect(updateQuizAction(updateInput)).rejects.toThrow("denied");
  await expect(
    deleteQuizAction({
      classCode: "ABC123",
      meetingId: 7,
      quizId: 12,
    }),
  ).rejects.toThrow("denied");
  expect(prisma.quiz.create).not.toHaveBeenCalled();
});
