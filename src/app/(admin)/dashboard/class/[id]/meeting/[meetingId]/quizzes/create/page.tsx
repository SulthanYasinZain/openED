import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import QuizEditor from "../quiz-editor";

export default async function CreateQuizPage({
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
      class: { select: { name: true } },
    },
  });

  if (!meeting) notFound();

  return (
    <QuizEditor
      classCode={classCode}
      className={meeting.class.name}
      meetingId={meetingId}
      topic={meeting.topic}
    />
  );
}
