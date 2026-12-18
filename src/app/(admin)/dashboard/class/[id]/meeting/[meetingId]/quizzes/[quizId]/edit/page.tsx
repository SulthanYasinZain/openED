import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { parseQuizQuestions } from "@/lib/quiz";
import QuizEditor from "../../quiz-editor";

export default async function EditQuizPage({
  params,
}: {
  params: Promise<{ id: string; meetingId: string; quizId: string }>;
}) {
  const {
    id: classCode,
    meetingId: meetingValue,
    quizId: quizValue,
  } = await params;
  const meetingId = Number(meetingValue);
  const quizId = Number(quizValue);
  if (
    !Number.isSafeInteger(meetingId) ||
    meetingId <= 0 ||
    !Number.isSafeInteger(quizId) ||
    quizId <= 0
  ) {
    notFound();
  }

  const quiz = await prisma.quiz.findFirst({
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
      questions: true,
      meeting: {
        select: {
          topic: true,
          class: { select: { name: true } },
        },
      },
    },
  });

  if (!quiz) notFound();

  return (
    <QuizEditor
      classCode={classCode}
      className={quiz.meeting.class.name}
      meetingId={meetingId}
      topic={quiz.meeting.topic}
      initialQuiz={{
        id: quiz.id,
        title: quiz.title,
        description: quiz.description,
        timeLimit: quiz.timeLimit,
        questions: parseQuizQuestions(quiz.questions),
      }}
    />
  );
}
