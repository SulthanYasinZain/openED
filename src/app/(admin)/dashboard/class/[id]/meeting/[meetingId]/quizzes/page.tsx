import { Quiz02Icon } from "@hugeicons/core-free-icons";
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
import { parseQuizQuestions } from "@/lib/quiz";
import QuizzesList from "./quizzes-list";

export default async function QuizzesPage({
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
      quizzes: {
        where: { isDeleted: false },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          description: true,
          timeLimit: true,
          maxScore: true,
          questions: true,
          createdAt: true,
          _count: {
            select: {
              attempts: { where: { isDeleted: false } },
            },
          },
        },
      },
    },
  });

  if (!meeting) notFound();

  const quizzes = meeting.quizzes.map((quiz) => {
    const parsedQuestions = parseQuizQuestions(quiz.questions);
    const choiceCount = parsedQuestions.filter(
      (item) => item.type === "CHOICE",
    ).length;
    const essayCount = parsedQuestions.filter(
      (item) => item.type === "ESSAY",
    ).length;

    return {
      id: quiz.id,
      title: quiz.title,
      description: quiz.description,
      timeLimit: quiz.timeLimit,
      maxScore: Number(quiz.maxScore),
      questionCount: parsedQuestions.length,
      choiceCount,
      essayCount,
      attemptCount: quiz._count.attempts,
      createdAt: quiz.createdAt.toISOString(),
    };
  });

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
                    icon={Quiz02Icon}
                    size={12}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  Quizzes
                </span>
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div className="mt-6">
        <QuizzesList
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
          quizzes={quizzes}
        />
      </div>
    </main>
  );
}
