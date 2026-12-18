import {
  Briefcase01Icon,
  Building02Icon,
  PlusSignIcon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import { notFound } from "next/navigation";
import BackForwardButtons from "@/components/back-forward-buttons";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { buttonVariants } from "@/components/ui/button";
import type { ClassStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";
import CopyCodeButton from "./copy-code-button";
import MeetingList from "./meeting-list";

interface PageProps {
  params: Promise<{ id: string }>;
}

const CLASS_STATUS_LABEL: Record<
  ClassStatus,
  { label: string; variant: "default" | "secondary" | "outline" }
> = {
  ACTIVE: { label: "Active", variant: "default" },
  INACTIVE: { label: "Inactive", variant: "secondary" },
  ARCHIVED: { label: "Archived", variant: "outline" },
};

export default async function ClassDetailPage({ params }: PageProps) {
  const { id: code } = await params;

  const classData = await prisma.class.findFirst({
    where: { code, isDeleted: false },
    select: {
      id: true,
      name: true,
      code: true,
      status: true,
      school: { select: { name: true } },
      teachers: {
        where: { isDeleted: false, teacher: { isDeleted: false } },
        select: {
          teacher: { select: { id: true, name: true, email: true } },
        },
      },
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
      meetings: {
        where: { isDeleted: false },
        orderBy: { scheduledAt: "asc" },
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
            select: { fileUrl: true },
          },
          _count: {
            select: {
              attendances: { where: { isDeleted: false } },
              grades: true,
              homework: { where: { isDeleted: false } },
              quizzes: { where: { isDeleted: false } },
            },
          },
        },
      },
    },
  });

  if (!classData) {
    notFound();
  }

  const studentCount = classData._count.studentEnrollments;
  const teachers = classData.teachers.map((item) => item.teacher);
  const teacherNames =
    teachers.length === 0
      ? null
      : teachers
          .slice(0, 2)
          .map((teacher) => teacher.name?.trim() || teacher.email)
          .join(", ") + (teachers.length > 2 ? ` +${teachers.length - 2}` : "");

  const statusMeta = CLASS_STATUS_LABEL[classData.status];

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
              <BreadcrumbPage>{classData.name}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight">
              {classData.name}
            </h1>
            <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
          </div>
          <div className="text-muted-foreground mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
            <span className="inline-flex items-center gap-1.5">
              <HugeiconsIcon
                icon={Building02Icon}
                size={14}
                strokeWidth={1.75}
                aria-hidden="true"
              />
              {classData.school.name}
            </span>
            <span aria-hidden="true" className="text-border">
              ·
            </span>
            <CopyCodeButton code={classData.code} />
            <span aria-hidden="true" className="text-border">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <HugeiconsIcon
                icon={UserGroupIcon}
                size={14}
                strokeWidth={1.75}
                aria-hidden="true"
              />
              {studentCount} {studentCount === 1 ? "student" : "students"}
            </span>
            <span aria-hidden="true" className="text-border">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <HugeiconsIcon
                icon={Briefcase01Icon}
                size={14}
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>
                {teachers.length}{" "}
                {teachers.length === 1 ? "teacher" : "teachers"}
              </span>
              {teacherNames && (
                <span className="text-muted-foreground/80">
                  ({teacherNames})
                </span>
              )}
            </span>
          </div>
        </div>
        <Link
          href={`/dashboard/class/${classData.code}/create`}
          className={cn(buttonVariants())}
        >
          <HugeiconsIcon
            icon={PlusSignIcon}
            strokeWidth={2}
            data-icon="inline-start"
            aria-hidden="true"
          />
          Create meeting
        </Link>
      </div>

      <section className="mt-8" aria-labelledby="meetings-heading">
        <div className="flex items-center gap-2">
          <h2
            id="meetings-heading"
            className="text-lg font-semibold tracking-tight"
          >
            Meetings
          </h2>
          <span className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs font-medium tabular-nums">
            {classData.meetings.length}
          </span>
        </div>
        <MeetingList
          classCode={classData.code}
          studentCount={studentCount}
          meetings={classData.meetings.map((meeting) => ({
            id: meeting.id,
            topic: meeting.topic,
            description: meeting.description,
            fileUrl: meeting.materials[0]?.fileUrl ?? null,
            scheduledAt: meeting.scheduledAt.toISOString(),
            status: meeting.status,
            attendanceCount: meeting._count.attendances,
            gradeCount: meeting._count.grades,
            assignmentCount: meeting._count.homework,
            quizCount: meeting._count.quizzes,
          }))}
        />
      </section>
    </main>
  );
}
