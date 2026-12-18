import { revalidatePath } from "next/cache";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { checkSession } from "@/lib/session";
import {
  createAssignmentAction,
  deleteAssignmentAction,
  updateAssignmentAction,
} from "./assignment";

jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("@/lib/session", () => ({ checkSession: jest.fn() }));
jest.mock("@/lib/audit", () => ({ logAudit: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    classMeeting: { findFirst: jest.fn() },
    homework: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    homeworkSubmission: { updateMany: jest.fn() },
    $transaction: jest.fn(),
  },
}));

const createInput = {
  classCode: " ABC123 ",
  meetingId: 7,
  title: " Sensor Lab ",
  description: " Build and calibrate ",
  instructions: " Upload your report ",
  dueDate: "2026-12-24T16:59:00.000Z",
  maxScore: 100,
};

const updateInput = {
  ...createInput,
  homeworkId: 15,
  title: " Updated Sensor Lab ",
  maxScore: 120,
};

beforeEach(() => {
  jest.resetAllMocks();
  (prisma.$transaction as jest.Mock).mockImplementation(
    async (fn: (tx: typeof prisma) => unknown) => fn(prisma),
  );
  (prisma.classMeeting.findFirst as jest.Mock).mockResolvedValue({
    id: 7,
    topic: "Introduction",
  });
  (prisma.homework.create as jest.Mock).mockResolvedValue({ id: 15 });
  (prisma.homework.findFirst as jest.Mock).mockResolvedValue({
    id: 15,
    title: "Sensor Lab",
    description: "Build and calibrate",
    instructions: "Upload your report",
    dueDate: new Date("2026-12-24T16:59:00.000Z"),
    maxScore: "100.00",
  });
});

it.each([
  [{ classCode: " " }, "Class is required."],
  [{ meetingId: 0 }, "Invalid meeting ID."],
  [{ title: " " }, "Enter an assignment title."],
  [{ maxScore: 0 }, "Max score must be greater than 0."],
  [{ maxScore: 1000 }, "Max score must be 999.99 or less."],
  [{ maxScore: 10.123 }, "Use at most 2 decimal places."],
])("validates assignment input %j", async (overrides, error) => {
  expect(
    await createAssignmentAction({ ...createInput, ...overrides }),
  ).toEqual({ error });
  expect(prisma.homework.create).not.toHaveBeenCalled();
});

it("rejects creating an assignment on a missing meeting", async () => {
  (prisma.classMeeting.findFirst as jest.Mock).mockResolvedValue(null);
  expect(await createAssignmentAction(createInput)).toEqual({
    error: "Meeting not found.",
  });
  expect(prisma.homework.create).not.toHaveBeenCalled();
});

it("creates an assignment, writes audit log, and revalidates paths", async () => {
  expect(await createAssignmentAction(createInput)).toEqual({
    success: true,
    id: 15,
  });
  expect(checkSession).toHaveBeenCalledWith("ADMIN");
  expect(prisma.homework.create).toHaveBeenCalledWith({
    data: {
      meetingId: 7,
      title: "Sensor Lab",
      description: "Build and calibrate",
      instructions: "Upload your report",
      dueDate: new Date("2026-12-24T16:59:00.000Z"),
      maxScore: 100,
    },
  });
  expect(logAudit).toHaveBeenCalledWith(
    expect.objectContaining({
      action: "CREATE",
      entityType: "Homework",
      entityId: 15,
    }),
  );
  expect(revalidatePath).toHaveBeenCalledWith("/dashboard/class/ABC123");
  expect(revalidatePath).toHaveBeenCalledWith(
    "/dashboard/class/ABC123/meeting/7/assignments",
  );
});

it("updates an assignment with diff metadata", async () => {
  expect(await updateAssignmentAction(updateInput)).toEqual({ success: true });
  expect(prisma.homework.update).toHaveBeenCalledWith({
    where: { id: 15 },
    data: {
      title: "Updated Sensor Lab",
      description: "Build and calibrate",
      instructions: "Upload your report",
      dueDate: new Date("2026-12-24T16:59:00.000Z"),
      maxScore: 120,
    },
  });
  expect(logAudit).toHaveBeenCalledWith(
    expect.objectContaining({
      action: "UPDATE",
      entityType: "Homework",
      entityId: 15,
      metadata: {
        changes: [
          {
            field: "title",
            previous: "Sensor Lab",
            next: "Updated Sensor Lab",
          },
          { field: "maxScore", previous: "100", next: "120" },
        ],
      },
    }),
  );
  expect(revalidatePath).toHaveBeenCalledWith(
    "/dashboard/class/ABC123/meeting/7/assignments",
  );
});

it("returns an error when updating a missing assignment", async () => {
  (prisma.homework.findFirst as jest.Mock).mockResolvedValue(null);
  expect(await updateAssignmentAction(updateInput)).toEqual({
    error: "Assignment not found.",
  });
  expect(prisma.homework.update).not.toHaveBeenCalled();
});

it("soft-deletes an assignment and its submissions", async () => {
  expect(
    await deleteAssignmentAction({
      classCode: "ABC123",
      meetingId: 7,
      homeworkId: 15,
    }),
  ).toEqual({ success: true });
  expect(prisma.homework.update).toHaveBeenCalledWith({
    where: { id: 15 },
    data: { isDeleted: true },
  });
  expect(prisma.homeworkSubmission.updateMany).toHaveBeenCalledWith({
    where: { homeworkId: 15, isDeleted: false },
    data: { isDeleted: true },
  });
  expect(logAudit).toHaveBeenCalledWith(
    expect.objectContaining({
      action: "DELETE",
      entityType: "Homework",
      entityId: 15,
    }),
  );
});

it("guards all assignment actions with admin access", async () => {
  (checkSession as jest.Mock).mockRejectedValue(new Error("denied"));
  await expect(createAssignmentAction(createInput)).rejects.toThrow("denied");
  await expect(updateAssignmentAction(updateInput)).rejects.toThrow("denied");
  await expect(
    deleteAssignmentAction({
      classCode: "ABC123",
      meetingId: 7,
      homeworkId: 15,
    }),
  ).rejects.toThrow("denied");
  expect(prisma.homework.create).not.toHaveBeenCalled();
});
