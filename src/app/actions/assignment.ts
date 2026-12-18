"use server";

import { revalidatePath } from "next/cache";
import {
  createAssignmentSchema,
  deleteAssignmentSchema,
  updateAssignmentSchema,
} from "@/lib/assignment";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { checkSession } from "@/lib/session";

type AssignmentActionResult = {
  success?: boolean;
  id?: number;
  error?: string;
};

export async function createAssignmentAction(
  input: unknown,
): Promise<AssignmentActionResult> {
  await checkSession("ADMIN");

  const parsed = createAssignmentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid assignment input.",
    };
  }

  const {
    classCode,
    meetingId,
    title,
    description,
    instructions,
    dueDate,
    maxScore,
  } = parsed.data;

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

    const homework = await prisma.homework.create({
      data: {
        meetingId,
        title,
        description: description || null,
        instructions: instructions || null,
        dueDate: dueDate ? new Date(dueDate) : null,
        maxScore,
      },
    });

    await logAudit({
      action: "CREATE",
      entityType: "Homework",
      entityId: homework.id,
      description: `Created assignment "${title}" in "${meeting.topic}"`,
    });

    revalidatePath(`/dashboard/class/${classCode}`);
    revalidatePath(
      `/dashboard/class/${classCode}/meeting/${meetingId}/assignments`,
    );

    return { success: true, id: homework.id };
  } catch (error) {
    console.error("Create assignment error:", error);
    return { error: "Unable to create assignment. Try again." };
  }
}

export async function updateAssignmentAction(
  input: unknown,
): Promise<AssignmentActionResult> {
  await checkSession("ADMIN");

  const parsed = updateAssignmentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid assignment input.",
    };
  }

  const {
    classCode,
    meetingId,
    homeworkId,
    title,
    description,
    instructions,
    dueDate,
    maxScore,
  } = parsed.data;

  try {
    const existing = await prisma.homework.findFirst({
      where: {
        id: homeworkId,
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
        instructions: true,
        dueDate: true,
        maxScore: true,
      },
    });

    if (!existing) {
      return { error: "Assignment not found." };
    }

    const nextDueDate = dueDate ? new Date(dueDate) : null;
    const nextDescription = description || null;
    const nextInstructions = instructions || null;

    await prisma.homework.update({
      where: { id: existing.id },
      data: {
        title,
        description: nextDescription,
        instructions: nextInstructions,
        dueDate: nextDueDate,
        maxScore,
      },
    });

    const changes = [
      { field: "title", previous: existing.title, next: title },
      {
        field: "dueDate",
        previous: existing.dueDate?.toISOString() ?? "—",
        next: nextDueDate?.toISOString() ?? "—",
      },
      {
        field: "maxScore",
        previous: String(Number(existing.maxScore)),
        next: String(maxScore),
      },
      {
        field: "description",
        previous: existing.description ?? "—",
        next: nextDescription ?? "—",
      },
      {
        field: "instructions",
        previous: existing.instructions ?? "—",
        next: nextInstructions ?? "—",
      },
    ].filter((change) => change.previous !== change.next);

    await logAudit({
      action: "UPDATE",
      entityType: "Homework",
      entityId: existing.id,
      description: `Updated assignment "${title}"`,
      metadata: changes.length > 0 ? { changes } : undefined,
    });

    revalidatePath(`/dashboard/class/${classCode}`);
    revalidatePath(
      `/dashboard/class/${classCode}/meeting/${meetingId}/assignments`,
    );

    return { success: true };
  } catch (error) {
    console.error("Update assignment error:", error);
    return { error: "Unable to update assignment. Try again." };
  }
}

export async function deleteAssignmentAction(
  input: unknown,
): Promise<AssignmentActionResult> {
  await checkSession("ADMIN");

  const parsed = deleteAssignmentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid assignment input.",
    };
  }

  const { classCode, meetingId, homeworkId } = parsed.data;

  try {
    const existing = await prisma.homework.findFirst({
      where: {
        id: homeworkId,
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
      return { error: "Assignment not found." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.homework.update({
        where: { id: existing.id },
        data: { isDeleted: true },
      });

      await tx.homeworkSubmission.updateMany({
        where: { homeworkId: existing.id, isDeleted: false },
        data: { isDeleted: true },
      });
    });

    await logAudit({
      action: "DELETE",
      entityType: "Homework",
      entityId: existing.id,
      description: `Deleted assignment "${existing.title}"`,
    });

    revalidatePath(`/dashboard/class/${classCode}`);
    revalidatePath(
      `/dashboard/class/${classCode}/meeting/${meetingId}/assignments`,
    );

    return { success: true };
  } catch (error) {
    console.error("Delete assignment error:", error);
    return { error: "Unable to delete assignment. Try again." };
  }
}
