"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import {
  calculateQuizMaxScore,
  createQuizSchema,
  deleteQuizSchema,
  updateQuizSchema,
} from "@/lib/quiz";
import { checkSession } from "@/lib/session";

type QuizActionResult = {
  success?: boolean;
  id?: number;
  error?: string;
};

export async function createQuizAction(
  input: unknown,
): Promise<QuizActionResult> {
  await checkSession("ADMIN");

  const parsed = createQuizSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid quiz input.",
    };
  }

  const { classCode, meetingId, title, description, timeLimit, questions } =
    parsed.data;

  try {
    const meeting = await prisma.classMeeting.findFirst({
      where: {
        id: meetingId,
        isDeleted: false,
        class: { code: classCode, isDeleted: false },
      },
      select: { id: true, topic: true },
    });

    if (!meeting) {
      return { error: "Meeting not found." };
    }

    const maxScore = calculateQuizMaxScore(questions);

    const quiz = await prisma.quiz.create({
      data: {
        meetingId,
        title,
        description: description || null,
        timeLimit: timeLimit ?? null,
        maxScore,
        questions: questions as unknown as Prisma.InputJsonValue,
      },
    });

    await logAudit({
      action: "CREATE",
      entityType: "Quiz",
      entityId: quiz.id,
      description: `Created quiz "${title}" (${questions.length} ${questions.length === 1 ? "question" : "questions"}) in "${meeting.topic}"`,
    });

    revalidatePath(`/dashboard/class/${classCode}`);
    revalidatePath(
      `/dashboard/class/${classCode}/meeting/${meetingId}/quizzes`,
    );

    return { success: true, id: quiz.id };
  } catch (error) {
    console.error("Create quiz error:", error);
    return { error: "Unable to create quiz. Try again." };
  }
}

export async function updateQuizAction(
  input: unknown,
): Promise<QuizActionResult> {
  await checkSession("ADMIN");

  const parsed = updateQuizSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid quiz input.",
    };
  }

  const {
    classCode,
    meetingId,
    quizId,
    title,
    description,
    timeLimit,
    questions,
  } = parsed.data;

  try {
    const existing = await prisma.quiz.findFirst({
      where: {
        id: quizId,
        meetingId,
        isDeleted: false,
        meeting: {
          isDeleted: false,
          class: { code: classCode, isDeleted: false },
        },
      },
      select: {
        id: true,
        title: true,
        description: true,
        timeLimit: true,
        maxScore: true,
        questions: true,
      },
    });

    if (!existing) {
      return { error: "Quiz not found." };
    }

    const nextDescription = description || null;
    const nextTimeLimit = timeLimit ?? null;
    const maxScore = calculateQuizMaxScore(questions);

    await prisma.quiz.update({
      where: { id: existing.id },
      data: {
        title,
        description: nextDescription,
        timeLimit: nextTimeLimit,
        maxScore,
        questions: questions as unknown as Prisma.InputJsonValue,
      },
    });

    const previousCount = Array.isArray(existing.questions)
      ? existing.questions.length
      : 0;
    const changes = [
      { field: "title", previous: existing.title, next: title },
      {
        field: "timeLimit",
        previous: existing.timeLimit ? `${existing.timeLimit} min` : "—",
        next: nextTimeLimit ? `${nextTimeLimit} min` : "—",
      },
      {
        field: "maxScore",
        previous: String(Number(existing.maxScore)),
        next: String(maxScore),
      },
      {
        field: "questions",
        previous: `${previousCount} questions`,
        next: `${questions.length} questions`,
      },
    ].filter((change) => change.previous !== change.next);

    await logAudit({
      action: "UPDATE",
      entityType: "Quiz",
      entityId: existing.id,
      description: `Updated quiz "${title}"`,
      metadata: changes.length > 0 ? { changes } : undefined,
    });

    revalidatePath(`/dashboard/class/${classCode}`);
    revalidatePath(
      `/dashboard/class/${classCode}/meeting/${meetingId}/quizzes`,
    );
    revalidatePath(
      `/dashboard/class/${classCode}/meeting/${meetingId}/quizzes/${existing.id}/edit`,
    );

    return { success: true };
  } catch (error) {
    console.error("Update quiz error:", error);
    return { error: "Unable to update quiz. Try again." };
  }
}

export async function deleteQuizAction(
  input: unknown,
): Promise<QuizActionResult> {
  await checkSession("ADMIN");

  const parsed = deleteQuizSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid quiz input.",
    };
  }

  const { classCode, meetingId, quizId } = parsed.data;

  try {
    const existing = await prisma.quiz.findFirst({
      where: {
        id: quizId,
        meetingId,
        isDeleted: false,
        meeting: {
          isDeleted: false,
          class: { code: classCode, isDeleted: false },
        },
      },
      select: { id: true, title: true },
    });

    if (!existing) {
      return { error: "Quiz not found." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.quiz.update({
        where: { id: existing.id },
        data: { isDeleted: true },
      });

      await tx.quizAttempt.updateMany({
        where: { quizId: existing.id, isDeleted: false },
        data: { isDeleted: true },
      });
    });

    await logAudit({
      action: "DELETE",
      entityType: "Quiz",
      entityId: existing.id,
      description: `Deleted quiz "${existing.title}"`,
    });

    revalidatePath(`/dashboard/class/${classCode}`);
    revalidatePath(
      `/dashboard/class/${classCode}/meeting/${meetingId}/quizzes`,
    );

    return { success: true };
  } catch (error) {
    console.error("Delete quiz error:", error);
    return { error: "Unable to delete quiz. Try again." };
  }
}
