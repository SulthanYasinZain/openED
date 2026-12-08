import { revalidatePath } from "next/cache";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { checkSession } from "@/lib/session";
import {
  createMeetingAction,
  deleteMeetingAction,
  findFileByHashAction,
  updateMeetingAction,
} from "./meeting";

jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("@/lib/session", () => ({ checkSession: jest.fn() }));
jest.mock("@/lib/audit", () => ({ logAudit: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    class: { findUnique: jest.fn() },
    classMeeting: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    learningMaterial: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

const input = {
  classCode: " ABC123 ",
  topic: " Introduction ",
  description: " Welcome ",
  scheduledAt: "2026-10-25T09:00:00Z",
  fileUrl: " https://files.example.com/intro.pdf ",
  fileHash: " abc ",
};

const updateInput = {
  classCode: " ABC123 ",
  meetingId: 7,
  topic: " Updated intro ",
  description: " Updated notes ",
  scheduledAt: "2026-10-26T10:30:00Z",
  status: "ONGOING" as const,
};

beforeEach(() => {
  jest.resetAllMocks();
  (prisma.$transaction as jest.Mock).mockImplementation(
    async (fn: (tx: typeof prisma) => unknown) => fn(prisma),
  );
  (prisma.class.findUnique as jest.Mock).mockResolvedValue({ id: 2 });
  (prisma.classMeeting.create as jest.Mock).mockResolvedValue({ id: 7 });
  (prisma.classMeeting.findFirst as jest.Mock).mockResolvedValue({
    id: 7,
    topic: "Introduction",
    description: "Welcome",
    scheduledAt: new Date("2026-10-25T09:00:00Z"),
    status: "UPCOMING",
    materials: [{ id: 12, fileUrl: "https://files.example.com/intro.pdf" }],
  });
});

it.each([
  [{ classCode: " " }, "Class is required"],
  [{ topic: " " }, "Topic name must be filled"],
  [{ scheduledAt: "not-a-date" }, "Invalid date"],
  [{ fileUrl: " " }, "File is required"],
])("validates meeting input %j", async (values, error) => {
  expect(await createMeetingAction({ ...input, ...values })).toEqual({ error });
  expect(prisma.classMeeting.create).not.toHaveBeenCalled();
});

it("rejects an unknown class", async () => {
  (prisma.class.findUnique as jest.Mock).mockResolvedValue(null);
  expect((await createMeetingAction(input)).error).toBe("Class not found");
  expect(prisma.classMeeting.create).not.toHaveBeenCalled();
});

it("creates a meeting and its file material together", async () => {
  expect(await createMeetingAction(input)).toEqual({});
  expect(checkSession).toHaveBeenCalledWith("ADMIN");
  expect(prisma.classMeeting.create).toHaveBeenCalledWith({
    data: {
      classId: 2,
      topic: "Introduction",
      description: "Welcome",
      scheduledAt: new Date(input.scheduledAt),
      materials: {
        create: {
          title: "Introduction",
          type: "FILE",
          fileUrl: "https://files.example.com/intro.pdf",
          fileHash: "abc",
        },
      },
    },
  });
  expect(logAudit).toHaveBeenCalledWith(
    expect.objectContaining({ action: "CREATE", entityId: 7 }),
  );
  expect(revalidatePath).toHaveBeenCalledWith("/dashboard");
  expect(revalidatePath).toHaveBeenCalledWith("/dashboard/class/ABC123");
});

it("normalizes blank optional meeting fields to null", async () => {
  await createMeetingAction({ ...input, description: " ", fileHash: null });
  expect(prisma.classMeeting.create).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({
        description: null,
        materials: { create: expect.objectContaining({ fileHash: null }) },
      }),
    }),
  );
});

it.each([
  [{ classCode: " " }, "Class is required"],
  [{ meetingId: 0 }, "Invalid meeting ID"],
  [{ topic: " " }, "Topic name must be filled"],
  [{ scheduledAt: "bad-date" }, "Invalid date"],
  [{ status: "ARCHIVED" as never }, "Invalid meeting status"],
])("validates update meeting input %j", async (values, error) => {
  expect(await updateMeetingAction({ ...updateInput, ...values })).toEqual({
    error,
  });
  expect(prisma.classMeeting.update).not.toHaveBeenCalled();
});

it("returns an error when updating a missing meeting", async () => {
  (prisma.classMeeting.findFirst as jest.Mock).mockResolvedValue(null);
  expect(await updateMeetingAction(updateInput)).toEqual({
    error: "Meeting not found",
  });
  expect(prisma.classMeeting.update).not.toHaveBeenCalled();
});

it("updates meeting details, syncs material title, logs audit, and revalidates", async () => {
  expect(await updateMeetingAction(updateInput)).toEqual({});
  expect(checkSession).toHaveBeenCalledWith("ADMIN");
  expect(prisma.classMeeting.update).toHaveBeenCalledWith({
    where: { id: 7 },
    data: {
      topic: "Updated intro",
      description: "Updated notes",
      scheduledAt: new Date(updateInput.scheduledAt),
      status: "ONGOING",
    },
  });
  expect(prisma.learningMaterial.update).toHaveBeenCalledWith({
    where: { id: 12 },
    data: { title: "Updated intro" },
  });
  expect(logAudit).toHaveBeenCalledWith(
    expect.objectContaining({
      action: "UPDATE",
      entityType: "ClassMeeting",
      entityId: 7,
    }),
  );
  expect(revalidatePath).toHaveBeenCalledWith("/dashboard");
  expect(revalidatePath).toHaveBeenCalledWith("/dashboard/class/ABC123");
  expect(revalidatePath).toHaveBeenCalledWith(
    "/dashboard/class/ABC123/meeting/7/attendance",
  );
  expect(revalidatePath).toHaveBeenCalledWith(
    "/dashboard/class/ABC123/meeting/7/grade",
  );
});

it("replaces material file when a new fileUrl is supplied on update", async () => {
  expect(
    await updateMeetingAction({
      ...updateInput,
      fileUrl: " https://files.example.com/v2.pdf ",
      fileHash: " hash2 ",
    }),
  ).toEqual({});
  expect(prisma.learningMaterial.update).toHaveBeenCalledWith({
    where: { id: 12 },
    data: {
      title: "Updated intro",
      fileUrl: "https://files.example.com/v2.pdf",
      fileHash: "hash2",
    },
  });
});

it("creates a material record on update when none existed", async () => {
  (prisma.classMeeting.findFirst as jest.Mock).mockResolvedValue({
    id: 7,
    topic: "Introduction",
    description: null,
    scheduledAt: new Date("2026-10-25T09:00:00Z"),
    status: "UPCOMING",
    materials: [],
  });
  expect(
    await updateMeetingAction({
      ...updateInput,
      fileUrl: "https://files.example.com/new.pdf",
      fileHash: "hash3",
    }),
  ).toEqual({});
  expect(prisma.learningMaterial.create).toHaveBeenCalledWith({
    data: {
      meetingId: 7,
      title: "Updated intro",
      type: "FILE",
      fileUrl: "https://files.example.com/new.pdf",
      fileHash: "hash3",
    },
  });
});

it("soft-deletes a meeting and its materials", async () => {
  expect(await deleteMeetingAction(" ABC123 ", 7)).toEqual({});
  expect(checkSession).toHaveBeenCalledWith("ADMIN");
  expect(prisma.classMeeting.update).toHaveBeenCalledWith({
    where: { id: 7 },
    data: { isDeleted: true },
  });
  expect(prisma.learningMaterial.updateMany).toHaveBeenCalledWith({
    where: { meetingId: 7, isDeleted: false },
    data: { isDeleted: true },
  });
  expect(logAudit).toHaveBeenCalledWith(
    expect.objectContaining({
      action: "DELETE",
      entityType: "ClassMeeting",
      entityId: 7,
    }),
  );
  expect(revalidatePath).toHaveBeenCalledWith("/dashboard");
  expect(revalidatePath).toHaveBeenCalledWith("/dashboard/class/ABC123");
});

it("skips duplicate-file lookup for an empty hash", async () => {
  expect(await findFileByHashAction(" ")).toEqual({ fileUrl: null });
  expect(prisma.learningMaterial.findFirst).not.toHaveBeenCalled();
});

it("reuses only a nondeleted file with the matching hash", async () => {
  (prisma.learningMaterial.findFirst as jest.Mock).mockResolvedValue({
    fileUrl: "https://files.example.com/existing.pdf",
  });
  expect(await findFileByHashAction(" abc ")).toEqual({
    fileUrl: "https://files.example.com/existing.pdf",
  });
  expect(prisma.learningMaterial.findFirst).toHaveBeenCalledWith({
    where: { fileHash: "abc", isDeleted: false },
    select: { fileUrl: true },
  });
});

it("returns null when the file is not found", async () => {
  (prisma.learningMaterial.findFirst as jest.Mock).mockResolvedValue(null);
  expect(await findFileByHashAction("abc")).toEqual({ fileUrl: null });
});

it("reports a file lookup failure", async () => {
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  try {
    (prisma.learningMaterial.findFirst as jest.Mock).mockRejectedValue(
      new Error("offline"),
    );
    expect(await findFileByHashAction("abc")).toEqual({
      fileUrl: null,
      error: "Failed to check for duplicates",
    });
  } finally {
    log.mockRestore();
  }
});

it("guards meeting actions and file lookup with admin access", async () => {
  (checkSession as jest.Mock).mockRejectedValue(new Error("denied"));
  await expect(createMeetingAction(input)).rejects.toThrow("denied");
  await expect(updateMeetingAction(updateInput)).rejects.toThrow("denied");
  await expect(deleteMeetingAction("ABC123", 7)).rejects.toThrow("denied");
  await expect(findFileByHashAction("abc")).rejects.toThrow("denied");
  expect(prisma.class.findUnique).not.toHaveBeenCalled();
  expect(prisma.learningMaterial.findFirst).not.toHaveBeenCalled();
});
