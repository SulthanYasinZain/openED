import { Task01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import { notFound } from "next/navigation";
import BackForwardButtons from "@/components/back-forward-buttons";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { prisma } from "@/lib/prisma";
import AssignmentsManager from "./assignments-manager";

export default async function AssignmentsPage({
  params,
}: {
  params: Promise<{ id: string; meetingId: string }>;
}) {
  const { id: classCode, meetingId: value } = await params;
  const meetingId = Number(value);
  if (!Number.isSafeInteger(meetingId) || meetingId <= 0) notFound();

  const meeting = await prisma.classMeeting.findFirst({
    where: {
      id: meetingId,
      isDeleted: false,
      class: { code: classCode, isDeleted: false },
    },
    select: {
      topic: true,
      scheduledAt: true,
      class: {
        select: {
          name: true,
          _count: {
            select: {
              studentEnrollments: {
                where: {
                  isDeleted: false,
                  student: { isDeleted: false, role: "STUDENT" },
                },
              },
            },
          },
        },
      },
      homework: {
        where: { isDeleted: false },
        orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
        select: {
          id: true,
          title: true,
          description: true,
          instructions: true,
          dueDate: true,
          maxScore: true,
          createdAt: true,
          _count: {
            select: {
              submissions: { where: { isDeleted: false } },
            },
          },
        },
      },
    },
  });

  if (!meeting) notFound();

  const assignments = meeting.homework.map((item) => ({
    id: item.id,
    title: item.title,
    description: item.description,
    instructions: item.instructions,
    dueDate: item.dueDate ? item.dueDate.toISOString() : null,
    maxScore: Number(item.maxScore),
    submissionCount: item._count.submissions,
    createdAt: item.createdAt.toISOString(),
  }));

  return (
    <main className="w-full px-6 py-10 text-[13px] text-foreground">
      <div className="flex items-center gap-0.5">
        <BackForwardButtons />
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href="/dashboard" />}>
                Dashboard
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink
                render={<Link href={`/dashboard/class/${classCode}`} />}
              >
                {meeting.class.name}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>
                <span className="inline-flex items-center gap-1.5">
                  <HugeiconsIcon
                    icon={Task01Icon}
                    size={12}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  Assignments
                </span>
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div className="mt-6">
        <AssignmentsManager
          classCode={classCode}
          meetingId={meetingId}
          topic={meeting.topic}
          className={meeting.class.name}
          scheduledAt={meeting.scheduledAt.toISOString()}
          dateLabel={meeting.scheduledAt.toLocaleDateString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
          timeLabel={meeting.scheduledAt.toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          })}
          studentCount={meeting.class._count.studentEnrollments}
          assignments={assignments}
        />
      </div>
    </main>
  );
}
