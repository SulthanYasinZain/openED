"use client";

import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  Cancel01Icon,
  CheckListIcon,
  Copy01Icon,
  Delete01Icon,
  PlusSignIcon,
  TextAlignLeftIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { createQuizAction, updateQuizAction } from "@/app/actions/quiz";
import BackForwardButtons from "@/components/back-forward-buttons";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  calculateQuizMaxScore,
  createChoiceQuestion,
  createEssayQuestion,
  createQuizId,
  type QuizQuestion,
} from "@/lib/quiz";
import { cn } from "@/lib/utils";

const QUESTION_TYPES = [
  { value: "CHOICE", label: "Multiple choice" },
  { value: "ESSAY", label: "Essay" },
] as const;

type InitialQuiz = {
  id: number;
  title: string;
  description: string | null;
  timeLimit: number | null;
  questions: QuizQuestion[];
};

export default function QuizEditor({
  classCode,
  className,
  meetingId,
  topic,
  initialQuiz,
}: {
  classCode: string;
  className: string;
  meetingId: number;
  topic: string;
  initialQuiz?: InitialQuiz;
}) {
  const router = useRouter();
  const isEditing = Boolean(initialQuiz);
  const titleRef = useRef<HTMLInputElement>(null);
  const timeLimitRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(initialQuiz?.title ?? "");
  const [description, setDescription] = useState(
    initialQuiz?.description ?? "",
  );
  const [timeLimit, setTimeLimit] = useState(
    initialQuiz?.timeLimit ? String(initialQuiz.timeLimit) : "",
  );
  const [questions, setQuestions] = useState<QuizQuestion[]>(() =>
    initialQuiz && initialQuiz.questions.length > 0
      ? initialQuiz.questions
      : [createChoiceQuestion()],
  );
  const [activeId, setActiveId] = useState<string>(
    () => questions[0]?.id ?? "",
  );
  const [isDirty, setIsDirty] = useState(false);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  const totalPoints = calculateQuizMaxScore(questions);
  const quizzesHref = `/dashboard/class/${classCode}/meeting/${meetingId}/quizzes`;

  useEffect(() => {
    if (!isDirty) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  function markDirty() {
    setIsDirty(true);
    if (error) setError("");
  }

  function updateQuestion(
    questionId: string,
    updater: (current: QuizQuestion) => QuizQuestion,
  ) {
    setQuestions((current) =>
      current.map((item) => (item.id === questionId ? updater(item) : item)),
    );
    markDirty();
  }

  function switchQuestionType(
    questionId: string,
    nextType: "CHOICE" | "ESSAY",
  ) {
    updateQuestion(questionId, (current) => {
      if (current.type === nextType) return current;
      if (nextType === "ESSAY") {
        return {
          id: current.id,
          type: "ESSAY",
          prompt: current.prompt,
          points: current.points,
          required: current.required,
          answerGuide: null,
        };
      }
      const blank = createChoiceQuestion();
      return {
        id: current.id,
        type: "CHOICE",
        prompt: current.prompt,
        points: current.points,
        required: current.required,
        options: blank.options,
        correctOptionId: blank.correctOptionId,
      };
    });
  }

  function insertQuestion(kind: "CHOICE" | "ESSAY") {
    const nextQuestion =
      kind === "CHOICE" ? createChoiceQuestion() : createEssayQuestion();
    setQuestions((current) => {
      const activeIndex = current.findIndex((item) => item.id === activeId);
      const insertAt = activeIndex >= 0 ? activeIndex + 1 : current.length;
      return [
        ...current.slice(0, insertAt),
        nextQuestion,
        ...current.slice(insertAt),
      ];
    });
    setActiveId(nextQuestion.id);
    markDirty();
  }

  function duplicateQuestion(questionId: string) {
    setQuestions((current) => {
      const index = current.findIndex((item) => item.id === questionId);
      if (index === -1) return current;
      const source = current[index];
      const nextId = createQuizId("q");
      let copy: QuizQuestion;
      if (source.type === "CHOICE") {
        const clonedOptions = source.options.map((option) => ({
          id: createQuizId("opt"),
          text: option.text,
        }));
        const correctIdx = source.options.findIndex(
          (option) => option.id === source.correctOptionId,
        );
        copy = {
          ...source,
          id: nextId,
          options: clonedOptions,
          correctOptionId:
            clonedOptions[Math.max(0, correctIdx)]?.id ?? clonedOptions[0].id,
        };
      } else {
        copy = { ...source, id: nextId };
      }
      setActiveId(copy.id);
      return [
        ...current.slice(0, index + 1),
        copy,
        ...current.slice(index + 1),
      ];
    });
    markDirty();
  }

  function moveQuestion(questionId: string, delta: -1 | 1) {
    setQuestions((current) => {
      const index = current.findIndex((item) => item.id === questionId);
      const target = index + delta;
      if (index === -1 || target < 0 || target >= current.length) {
        return current;
      }
      const next = [...current];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
    markDirty();
  }

  function deleteQuestion(questionId: string) {
    setQuestions((current) => {
      if (current.length <= 1) return current;
      const index = current.findIndex((item) => item.id === questionId);
      const next = current.filter((item) => item.id !== questionId);
      if (activeId === questionId) {
        const fallback = next[Math.min(index, next.length - 1)];
        if (fallback) setActiveId(fallback.id);
      }
      return next;
    });
    markDirty();
  }

  function validateForm(): string | null {
    if (!title.trim()) {
      titleRef.current?.focus();
      return "Enter a quiz title.";
    }

    if (timeLimit.trim()) {
      const minutes = Number(timeLimit);
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) {
        timeLimitRef.current?.focus();
        return "Time limit must be a whole number between 1 and 600 minutes.";
      }
    }

    if (questions.length === 0) {
      return "Add at least 1 question.";
    }

    for (let index = 0; index < questions.length; index++) {
      const question = questions[index];
      const label = `Question ${index + 1}`;
      if (!question.prompt.trim()) {
        setActiveId(question.id);
        return `${label}: Enter a question prompt.`;
      }
      if (
        !Number.isFinite(question.points) ||
        question.points <= 0 ||
        question.points > 999.99 ||
        Math.round(question.points * 100) !== question.points * 100
      ) {
        setActiveId(question.id);
        return `${label}: Enter valid points between 0.01 and 999.99.`;
      }
      if (question.type === "CHOICE") {
        if (question.options.length < 2) {
          setActiveId(question.id);
          return `${label}: Add at least 2 options.`;
        }
        if (question.options.some((option) => !option.text.trim())) {
          setActiveId(question.id);
          return `${label}: Fill in every option label.`;
        }
        if (
          !question.options.some(
            (option) => option.id === question.correctOptionId,
          )
        ) {
          setActiveId(question.id);
          return `${label}: Select the correct option.`;
        }
      }
    }

    if (totalPoints > 999.99) {
      return "Total quiz points cannot exceed 999.99.";
    }

    return null;
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError("");
    const parsedTimeLimit = timeLimit.trim() ? Number(timeLimit) : null;
    const normalizedQuestions: QuizQuestion[] = questions.map((question) => {
      if (question.type === "CHOICE") {
        return {
          ...question,
          prompt: question.prompt.trim(),
          options: question.options.map((option) => ({
            ...option,
            text: option.text.trim(),
          })),
        };
      }
      return {
        ...question,
        prompt: question.prompt.trim(),
        answerGuide: question.answerGuide?.trim() || null,
      };
    });

    startTransition(async () => {
      try {
        const payload = {
          classCode,
          meetingId,
          title: title.trim(),
          description: description.trim() || null,
          timeLimit: parsedTimeLimit,
          questions: normalizedQuestions,
        };

        const result = initialQuiz
          ? await updateQuizAction({ ...payload, quizId: initialQuiz.id })
          : await createQuizAction(payload);

        if (result.error) {
          setError(result.error);
          toast.error(result.error);
          return;
        }

        setIsDirty(false);
        toast.success(isEditing ? "Quiz updated" : "Quiz created");
        router.push(quizzesHref);
        router.refresh();
      } catch {
        const message = isEditing
          ? "Unable to update quiz. Try again."
          : "Unable to create quiz. Try again.";
        setError(message);
        toast.error(message);
      }
    });
  }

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
                {className}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href={quizzesHref} />}>
                Quizzes
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>
                {isEditing ? "Edit quiz" : "Create quiz"}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {isEditing ? "Edit quiz" : "Create quiz"}
            </h1>
            <p className="text-muted-foreground mt-1.5 text-sm tabular-nums">
              {topic} · {questions.length}{" "}
              {questions.length === 1 ? "question" : "questions"} ·{" "}
              {totalPoints} pts
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={quizzesHref}
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              Cancel
            </Link>
            <Button type="submit" disabled={isPending}>
              {isPending
                ? "Saving…"
                : isEditing
                  ? "Save changes"
                  : "Create quiz"}
            </Button>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="border-destructive/40 bg-destructive/10 text-destructive mt-4 rounded-lg border px-4 py-2.5 text-sm"
          >
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-5 lg:flex-row lg:items-start">
          <div className="flex w-full max-w-3xl flex-col gap-4">
            <section
              aria-label="Quiz details"
              className="border-border border-t-primary bg-card rounded-xl border border-t-4 p-6 shadow-[0_1px_2px_0_oklch(0_0_0/0.03)]"
            >
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="quiz-title">Quiz title</Label>
                  <Input
                    ref={titleRef}
                    id="quiz-title"
                    value={title}
                    maxLength={150}
                    placeholder="Untitled quiz"
                    className="h-10 text-base font-semibold"
                    onChange={(event) => {
                      setTitle(event.target.value);
                      markDirty();
                    }}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="quiz-description">Description</Label>
                  <Textarea
                    id="quiz-description"
                    rows={2}
                    maxLength={1000}
                    placeholder="Add instructions or context for students…"
                    value={description}
                    onChange={(event) => {
                      setDescription(event.target.value);
                      markDirty();
                    }}
                  />
                </div>

                <div className="border-border/80 mt-1 flex flex-wrap items-end justify-between gap-4 border-t pt-4">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="quiz-time-limit">
                      Time limit (minutes)
                    </Label>
                    <Input
                      ref={timeLimitRef}
                      id="quiz-time-limit"
                      type="number"
                      min={1}
                      max={600}
                      placeholder="No limit"
                      value={timeLimit}
                      onChange={(event) => {
                        setTimeLimit(event.target.value);
                        markDirty();
                      }}
                      className="w-36 text-base tabular-nums md:text-sm"
                    />
                  </div>
                  <div className="text-right">
                    <span className="text-muted-foreground block text-xs">
                      Total score
                    </span>
                    <span className="text-base font-semibold tabular-nums text-foreground">
                      {totalPoints} pts
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {questions.map((question, index) => {
              const isActive = activeId === question.id;
              return (
                <section
                  key={question.id}
                  aria-label={`Question ${index + 1}`}
                  onFocus={() => setActiveId(question.id)}
                  className={cn(
                    "bg-card rounded-xl border p-5 transition-shadow duration-150",
                    isActive
                      ? "border-border border-l-primary border-l-4 shadow-sm"
                      : "border-border shadow-[0_1px_2px_0_oklch(0_0_0/0.02)]",
                  )}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <span className="bg-muted text-muted-foreground inline-flex h-7 w-9 shrink-0 items-center justify-center rounded-md text-xs font-semibold tabular-nums">
                      Q{index + 1}
                    </span>
                    <Input
                      aria-label={`Question ${index + 1} prompt`}
                      placeholder="Enter your question…"
                      value={question.prompt}
                      maxLength={2000}
                      onChange={(event) =>
                        updateQuestion(question.id, (current) => ({
                          ...current,
                          prompt: event.target.value,
                        }))
                      }
                      className="flex-1 text-base font-medium md:text-sm"
                    />
                    <Select
                      items={QUESTION_TYPES}
                      value={question.type}
                      onValueChange={(value) => {
                        if (value === "CHOICE" || value === "ESSAY") {
                          switchQuestionType(question.id, value);
                        }
                      }}
                    >
                      <SelectTrigger
                        aria-label={`Question ${index + 1} type`}
                        className="w-full sm:w-44"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {QUESTION_TYPES.map((option) => (
                            <SelectItem
                              key={option.value}
                              value={option.value}
                              className="px-3 py-2"
                            >
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </div>

                  {question.type === "CHOICE" ? (
                    <div className="mt-4 flex flex-col gap-2.5 pl-0 sm:pl-12">
                      {question.options.map((option, optIndex) => {
                        const isCorrect =
                          question.correctOptionId === option.id;
                        return (
                          <div
                            key={option.id}
                            className="flex items-center gap-2.5"
                          >
                            <input
                              type="radio"
                              name={`correct-${question.id}`}
                              checked={isCorrect}
                              aria-label={`Mark option ${optIndex + 1} as correct for question ${index + 1}`}
                              onChange={() =>
                                updateQuestion(question.id, (current) =>
                                  current.type === "CHOICE"
                                    ? { ...current, correctOptionId: option.id }
                                    : current,
                                )
                              }
                              className="accent-primary size-4 shrink-0 cursor-pointer"
                            />
                            <Input
                              aria-label={`Question ${index + 1} option ${optIndex + 1}`}
                              placeholder={`Option ${optIndex + 1}`}
                              value={option.text}
                              maxLength={300}
                              onChange={(event) =>
                                updateQuestion(question.id, (current) =>
                                  current.type === "CHOICE"
                                    ? {
                                        ...current,
                                        options: current.options.map((item) =>
                                          item.id === option.id
                                            ? {
                                                ...item,
                                                text: event.target.value,
                                              }
                                            : item,
                                        ),
                                      }
                                    : current,
                                )
                              }
                              className="flex-1 text-base md:text-sm"
                            />
                            {isCorrect && (
                              <span className="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-300 shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium">
                                Answer
                              </span>
                            )}
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              disabled={question.options.length <= 2}
                              aria-label={`Remove option ${optIndex + 1} from question ${index + 1}`}
                              onClick={() =>
                                updateQuestion(question.id, (current) => {
                                  if (
                                    current.type !== "CHOICE" ||
                                    current.options.length <= 2
                                  ) {
                                    return current;
                                  }
                                  const nextOptions = current.options.filter(
                                    (item) => item.id !== option.id,
                                  );
                                  const nextCorrect =
                                    current.correctOptionId === option.id
                                      ? nextOptions[0].id
                                      : current.correctOptionId;
                                  return {
                                    ...current,
                                    options: nextOptions,
                                    correctOptionId: nextCorrect,
                                  };
                                })
                              }
                            >
                              <HugeiconsIcon
                                icon={Cancel01Icon}
                                size={14}
                                strokeWidth={2}
                                aria-hidden="true"
                              />
                            </Button>
                          </div>
                        );
                      })}
                      <div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={question.options.length >= 10}
                          onClick={() =>
                            updateQuestion(question.id, (current) =>
                              current.type === "CHOICE" &&
                              current.options.length < 10
                                ? {
                                    ...current,
                                    options: [
                                      ...current.options,
                                      { id: createQuizId("opt"), text: "" },
                                    ],
                                  }
                                : current,
                            )
                          }
                        >
                          <HugeiconsIcon
                            icon={PlusSignIcon}
                            strokeWidth={2}
                            data-icon="inline-start"
                            aria-hidden="true"
                          />
                          Add option
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 flex flex-col gap-3 pl-0 sm:pl-12">
                      <div className="border-border bg-muted/20 text-muted-foreground rounded-lg border border-dashed px-3 py-2.5 text-xs">
                        Long answer text — students will write their response
                        here.
                      </div>
                      <Textarea
                        rows={2}
                        maxLength={2000}
                        aria-label={`Question ${index + 1} grading rubric`}
                        placeholder="Optional sample answer or grading rubric for mentors…"
                        value={question.answerGuide ?? ""}
                        onChange={(event) =>
                          updateQuestion(question.id, (current) =>
                            current.type === "ESSAY"
                              ? { ...current, answerGuide: event.target.value }
                              : current,
                          )
                        }
                      />
                    </div>
                  )}

                  <div className="border-border/80 mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3 pl-0 sm:pl-12">
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="flex items-center gap-2">
                        <Label
                          htmlFor={`points-${question.id}`}
                          className="text-muted-foreground text-xs"
                        >
                          Points
                        </Label>
                        <Input
                          id={`points-${question.id}`}
                          aria-label={`Question ${index + 1} points`}
                          type="number"
                          min={0.5}
                          max={999.99}
                          step="0.5"
                          value={
                            Number.isNaN(question.points) ? "" : question.points
                          }
                          onChange={(event) => {
                            const raw = event.target.value;
                            const value = raw === "" ? Number.NaN : Number(raw);
                            updateQuestion(question.id, (current) => ({
                              ...current,
                              points: value,
                            }));
                          }}
                          className="h-7 w-20 text-base tabular-nums md:text-xs"
                        />
                      </div>

                      <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
                        <input
                          type="checkbox"
                          checked={question.required}
                          onChange={(event) =>
                            updateQuestion(question.id, (current) => ({
                              ...current,
                              required: event.target.checked,
                            }))
                          }
                          className="accent-primary size-3.5"
                        />
                        <span>Required</span>
                      </label>
                    </div>

                    <div className="flex items-center gap-0.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={index === 0}
                        aria-label={`Move question ${index + 1} up`}
                        onClick={() => moveQuestion(question.id, -1)}
                      >
                        <HugeiconsIcon
                          icon={ArrowUp01Icon}
                          size={14}
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={index === questions.length - 1}
                        aria-label={`Move question ${index + 1} down`}
                        onClick={() => moveQuestion(question.id, 1)}
                      >
                        <HugeiconsIcon
                          icon={ArrowDown01Icon}
                          size={14}
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Duplicate question ${index + 1}`}
                        onClick={() => duplicateQuestion(question.id)}
                      >
                        <HugeiconsIcon
                          icon={Copy01Icon}
                          size={14}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={questions.length <= 1}
                        aria-label={`Delete question ${index + 1}`}
                        onClick={() => deleteQuestion(question.id)}
                        className="hover:text-destructive"
                      >
                        <HugeiconsIcon
                          icon={Delete01Icon}
                          size={14}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </Button>
                    </div>
                  </div>
                </section>
              );
            })}

            <div className="border-border bg-card flex flex-wrap items-center gap-2 rounded-xl border border-dashed p-3">
              <span className="text-muted-foreground mr-auto px-1 text-xs">
                Add another question
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => insertQuestion("CHOICE")}
              >
                <HugeiconsIcon
                  icon={CheckListIcon}
                  strokeWidth={1.75}
                  data-icon="inline-start"
                  aria-hidden="true"
                />
                Multiple choice
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => insertQuestion("ESSAY")}
              >
                <HugeiconsIcon
                  icon={TextAlignLeftIcon}
                  strokeWidth={1.75}
                  data-icon="inline-start"
                  aria-hidden="true"
                />
                Essay
              </Button>
            </div>
          </div>

          <aside
            aria-label="Question palette"
            className="hidden lg:sticky lg:top-6 lg:flex lg:flex-col lg:gap-1.5 lg:rounded-xl lg:border lg:border-border lg:bg-card lg:p-2 lg:shadow-xs"
          >
            <span className="text-muted-foreground px-2 pt-1 pb-0.5 text-xs font-medium uppercase tracking-wider">
              Add question
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="justify-start"
              onClick={() => insertQuestion("CHOICE")}
            >
              <HugeiconsIcon
                icon={CheckListIcon}
                strokeWidth={1.75}
                data-icon="inline-start"
                aria-hidden="true"
              />
              Multiple choice
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="justify-start"
              onClick={() => insertQuestion("ESSAY")}
            >
              <HugeiconsIcon
                icon={TextAlignLeftIcon}
                strokeWidth={1.75}
                data-icon="inline-start"
                aria-hidden="true"
              />
              Essay
            </Button>
          </aside>
        </div>
      </form>
    </main>
  );
}
