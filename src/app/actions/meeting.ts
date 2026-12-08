"use server";

import { revalidatePath } from "next/cache";
import type { MeetingStatus } from "@/generated/prisma/client";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { checkSession } from "@/lib/session";

type CreateMeetingInput = {
  classCode: string;
  topic: string;
  description: string | null;
  scheduledAt: string;
  fileUrl: string;
  fileHash: string | null;
};

export type UpdateMeetingInput = {
  classCode: string;
  meetingId: number;
  topic: string;
  description: string | null;
  scheduledAt: string;
  status: MeetingStatus;
  fileUrl?: string | null;
  fileHash?: string | null;
};

type MeetingActionResult = {
  error?: string;
};

const VALID_MEETING_STATUSES: readonly MeetingStatus[] = [
  "UPCOMING",
  "ONGOING",
  "COMPLETED",
  "CANCELLED",
];

export async function createMeetingAction(
  input: CreateMeetingInput,
): Promise<MeetingActionResult> {
  await checkSession("ADMIN");

  const topic = input.topic.trim();
  const scheduledAt = new Date(input.scheduledAt);

  if (!input.classCode.trim()) {
    return { error: "Class is required" };
  }

  if (!topic) {
    return { error: "Topic name must be filled" };
  }

  if (Number.isNaN(scheduledAt.getTime())) {
    return { error: "Invalid date" };
  }

  if (!input.fileUrl.trim()) {
    return { error: "File is required" };
  }

  const classData = await prisma.class.findUnique({
    where: { code: input.classCode.trim() },
    select: { id: true },
  });

  if (!classData) {
    return { error: "Class not found" };
  }

  try {
    const meeting = await prisma.classMeeting.create({
      data: {
        classId: classData.id,
        topic,
        description: input.description?.trim() || null,
        scheduledAt,
        materials: {
          create: {
            title: topic,
            type: "FILE",
            fileUrl: input.fileUrl.trim(),
            fileHash: input.fileHash?.trim() || null,
          },
        },
      },
    });

    await logAudit({
      action: "CREATE",
      entityType: "ClassMeeting",
      entityId: meeting.id,
      description: `Created meeting "${topic}" in class ${input.classCode.trim()}`,
    });

    revalidatePath("/dashboard");
    revalidatePath(`/dashboard/class/${input.classCode.trim()}`);

    return {};
  } catch (error) {
    console.error("Create meeting error:", error);

    return { error: "Failed to save meeting" };
  }
}

export async function updateMeetingAction(
  input: UpdateMeetingInput,
): Promise<MeetingActionResult> {
  await checkSession("ADMIN");

  const classCode = input.classCode.trim();
  const topic = input.topic.trim();
  const description = input.description?.trim() || null;
  const scheduledAt = new Date(input.scheduledAt);
  const newFileUrl = input.fileUrl?.trim() || null;
  const newFileHash = input.fileHash?.trim() || null;

  if (!classCode) {
    return { error: "Class is required" };
  }

  if (!Number.isInteger(input.meetingId) || input.meetingId <= 0) {
    return { error: "Invalid meeting ID" };
  }

  if (!topic) {
    return { error: "Topic name must be filled" };
  }

  if (Number.isNaN(scheduledAt.getTime())) {
    return { error: "Invalid date" };
  }

  if (!VALID_MEETING_STATUSES.includes(input.status)) {
    return { error: "Invalid meeting status" };
  }

  try {
    const existing = await prisma.classMeeting.findFirst({
      where: {
        id: input.meetingId,
        isDeleted: false,
        class: { code: classCode, isDeleted: false },
      },
      select: {
        id: true,
        topic: true,
        description: true,
        scheduledAt: true,
        status: true,
        materials: {
          where: { isDeleted: false, type: "FILE" },
          orderBy: { id: "asc" },
          take: 1,
          select: { id: true, fileUrl: true },
        },
      },
    });

    if (!existing) {
      return { error: "Meeting not found" };
    }

    const existingMaterial = existing.materials[0] ?? null;

    await prisma.$transaction(async (tx) => {
      await tx.classMeeting.update({
        where: { id: existing.id },
        data: {
          topic,
          description,
          scheduledAt,
          status: input.status,
        },
      });

      if (newFileUrl) {
        if (existingMaterial) {
          await tx.learningMaterial.update({
            where: { id: existingMaterial.id },
            data: {
              title: topic,
              fileUrl: newFileUrl,
              fileHash: newFileHash,
            },
          });
        } else {
          await tx.learningMaterial.create({
            data: {
              meetingId: existing.id,
              title: topic,
              type: "FILE",
              fileUrl: newFileUrl,
              fileHash: newFileHash,
            },
          });
        }
      } else if (existingMaterial && existing.topic !== topic) {
        await tx.learningMaterial.update({
          where: { id: existingMaterial.id },
          data: { title: topic },
        });
      }
    });

    const changes = [
      { field: "topic", previous: existing.topic, next: topic },
      { field: "status", previous: existing.status, next: input.status },
      {
        field: "scheduledAt",
        previous: existing.scheduledAt.toISOString(),
        next: scheduledAt.toISOString(),
      },
      {
        field: "description",
        previous: existing.description ?? "—",
        next: description ?? "—",
      },
      ...(newFileUrl
        ? [
            {
              field: "fileUrl",
              previous: existingMaterial?.fileUrl ?? "—",
              next: newFileUrl,
            },
          ]
        : []),
    ].filter((change) => change.previous !== change.next);

    await logAudit({
      action: "UPDATE",
      entityType: "ClassMeeting",
      entityId: existing.id,
      description: `Updated meeting "${topic}" in class ${classCode}`,
      metadata: changes.length > 0 ? { changes } : undefined,
    });

    revalidatePath("/dashboard");
    revalidatePath(`/dashboard/class/${classCode}`);
    revalidatePath(
      `/dashboard/class/${classCode}/meeting/${existing.id}/attendance`,
    );
    revalidatePath(
      `/dashboard/class/${classCode}/meeting/${existing.id}/grade`,
    );

    return {};
  } catch (error) {
    console.error("Update meeting error:", error);

    return { error: "Failed to update meeting" };
  }
}

export async function deleteMeetingAction(
  classCodeInput: string,
  meetingId: number,
): Promise<MeetingActionResult> {
  await checkSession("ADMIN");

  const classCode = classCodeInput.trim();

  if (!classCode) {
    return { error: "Class is required" };
  }

  if (!Number.isInteger(meetingId) || meetingId <= 0) {
    return { error: "Invalid meeting ID" };
  }

  try {
    const existing = await prisma.classMeeting.findFirst({
      where: {
        id: meetingId,
        isDeleted: false,
        class: { code: classCode, isDeleted: false },
      },
      select: { id: true, topic: true },
    });

    if (!existing) {
      return { error: "Meeting not found" };
    }

    await prisma.$transaction(async (tx) => {
      await tx.classMeeting.update({
        where: { id: existing.id },
        data: { isDeleted: true },
      });

      await tx.learningMaterial.updateMany({
        where: { meetingId: existing.id, isDeleted: false },
        data: { isDeleted: true },
      });
    });

    await logAudit({
      action: "DELETE",
      entityType: "ClassMeeting",
      entityId: existing.id,
      description: `Deleted meeting "${existing.topic}" from class ${classCode}`,
    });

    revalidatePath("/dashboard");
    revalidatePath(`/dashboard/class/${classCode}`);

    return {};
  } catch (error) {
    console.error("Delete meeting error:", error);

    return { error: "Failed to delete meeting" };
  }
}

type FindFileResult = {
  fileUrl: string | null;
  error?: string;
};

export async function findFileByHashAction(
  fileHash: string,
): Promise<FindFileResult> {
  await checkSession("ADMIN");

  if (!fileHash.trim()) {
    return { fileUrl: null };
  }

  try {
    const material = await prisma.learningMaterial.findFirst({
      where: { fileHash: fileHash.trim(), isDeleted: false },
      select: { fileUrl: true },
    });

    return { fileUrl: material?.fileUrl ?? null };
  } catch (error) {
    console.error("Find file by hash error:", error);

    return { fileUrl: null, error: "Failed to check for duplicates" };
  }
}
