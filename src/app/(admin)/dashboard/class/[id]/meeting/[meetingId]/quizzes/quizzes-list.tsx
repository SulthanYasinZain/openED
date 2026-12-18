"use client";

import {
  Calendar01Icon,
  Cancel01Icon,
  Clock01Icon,
  Delete01Icon,
  MoreHorizontalIcon,
  PencilEdit01Icon,
  PlusSignIcon,
  Quiz02Icon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteQuizAction } from "@/app/actions/quiz";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface QuizListItem {
  id: number;
  title: string;
  description: string | null;
  timeLimit: number | null;
  maxScore: number;
  questionCount: number;
  choiceCount: number;
  essayCount: number;
  attemptCount: number;
  createdAt: string;
}

export default function QuizzesList({
  classCode,
  meetingId,
  topic,
  className,
  scheduledAt,
  dateLabel,
  timeLabel,
  studentCount,
  quizzes,
}: {
  classCode: string;
  meetingId: number;
  topic: string;
  className: string;
  scheduledAt: string;
  dateLabel: string;
  timeLabel: string;
  studentCount: number;
  quizzes: QuizListItem[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [deletingQuiz, setDeletingQuiz] = useState<QuizListItem | null>(null);
  const [isDeleting, startDelete] = useTransition();

  const filtered = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return quizzes;
    return quizzes.filter(
      (quiz) =>
        quiz.title.toLowerCase().includes(trimmed) ||
        (quiz.description?.toLowerCase().includes(trimmed) ?? false),
    );
  }, [quizzes, query]);

  function handleConfirmDelete() {
    if (!deletingQuiz) return;
    const target = deletingQuiz;
    startDelete(async () => {
      const result = await deleteQuizAction({
        classCode,
        meetingId,
        quizId: target.id,
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(`Deleted "${target.title}"`);
      setDeletingQuiz(null);
      router.refresh();
    });
  }

  const createHref = `/dashboard/class/${classCode}/meeting/${meetingId}/quizzes/create`;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Quizzes</h1>
          <p className="text-muted-foreground mt-1.5 text-sm">
            Build multiple-choice and essay quizzes for{" "}
            <span className="text-foreground font-medium">{topic}</span>.
          </p>
          <div className="text-muted-foreground mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <HugeiconsIcon
                icon={Calendar01Icon}
                size={14}
                strokeWidth={1.75}
                aria-hidden="true"
                className="text-muted-foreground"
              />
              <time dateTime={scheduledAt}>{dateLabel}</time>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {timeLabel} · {className}
            </span>
          </div>
        </div>
        <Link href={createHref} className={cn(buttonVariants(), "shrink-0")}>
          <HugeiconsIcon
            icon={PlusSignIcon}
            strokeWidth={2}
            data-icon="inline-start"
            aria-hidden="true"
          />
          Create quiz
        </Link>
      </div>

      {quizzes.length === 0 ? (
        <div className="border-border bg-card mt-6 flex flex-col items-center justify-center gap-2 rounded-xl border px-6 py-16 text-center">
          <span className="bg-muted text-muted-foreground flex size-10 items-center justify-center rounded-full">
            <HugeiconsIcon
              icon={Quiz02Icon}
              size={18}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </span>
          <p className="text-sm font-medium text-foreground">No quizzes yet</p>
          <p className="text-muted-foreground max-w-sm text-xs">
            Build a multiple-choice or essay quiz for students in this session.
          </p>
          <Link
            href={createHref}
            className={cn(buttonVariants({ size: "sm" }), "mt-2")}
          >
            <HugeiconsIcon
              icon={PlusSignIcon}
              strokeWidth={2}
              data-icon="inline-start"
              aria-hidden="true"
            />
            Create quiz
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted-foreground text-xs tabular-nums">
              {filtered.length} of {quizzes.length}{" "}
              {quizzes.length === 1 ? "quiz" : "quizzes"}
            </p>
            <div className="relative w-full sm:w-64">
              <HugeiconsIcon
                icon={Search01Icon}
                size={14}
                strokeWidth={2}
                aria-hidden="true"
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2"
              />
              <Input
                type="search"
                aria-label="Search quizzes"
                placeholder="Search quizzes…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="h-8 pr-8 pl-8 text-base md:text-xs"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                  className="text-muted-foreground hover:text-foreground focus-visible:ring-ring absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 focus-visible:ring-2 focus-visible:outline-none"
                >
                  <HugeiconsIcon
                    icon={Cancel01Icon}
                    size={12}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="border-border bg-card mt-4 flex flex-col items-center justify-center gap-2 rounded-xl border px-6 py-12 text-center">
              <p className="text-sm font-medium text-foreground">
                No quizzes match your search.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-1"
                onClick={() => setQuery("")}
              >
                Clear search
              </Button>
            </div>
          ) : (
            <div className="border-border bg-card mt-4 divide-y divide-border overflow-hidden rounded-xl border shadow-[0_1px_2px_0_oklch(0_0_0/0.03)]">
              {filtered.map((quiz) => (
                <article
                  key={quiz.id}
                  className="hover:bg-muted/20 flex flex-col gap-4 px-5 py-4 transition-colors duration-150 lg:flex-row lg:items-start lg:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="break-words text-sm font-semibold text-foreground">
                        {quiz.title}
                      </h2>
                      {quiz.choiceCount > 0 && (
                        <span className="border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/70 dark:bg-blue-950/50 dark:text-blue-300 inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium tabular-nums">
                          {quiz.choiceCount} choice
                        </span>
                      )}
                      {quiz.essayCount > 0 && (
                        <span className="border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900/70 dark:bg-violet-950/50 dark:text-violet-300 inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium tabular-nums">
                          {quiz.essayCount} essay
                        </span>
                      )}
                    </div>

                    <div className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tabular-nums">
                      <span>
                        {quiz.questionCount}{" "}
                        {quiz.questionCount === 1 ? "question" : "questions"}
                      </span>
                      <span aria-hidden="true" className="text-border">
                        ·
                      </span>
                      <span>Max {quiz.maxScore} pts</span>
                      <span aria-hidden="true" className="text-border">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <HugeiconsIcon
                          icon={Clock01Icon}
                          size={13}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        {quiz.timeLimit
                          ? `${quiz.timeLimit} min`
                          : "No time limit"}
                      </span>
                      {studentCount > 0 && (
                        <>
                          <span aria-hidden="true" className="text-border">
                            ·
                          </span>
                          <span>
                            {quiz.attemptCount}/{studentCount} attempts
                          </span>
                        </>
                      )}
                    </div>

                    {quiz.description && (
                      <p className="text-muted-foreground mt-2 max-w-[68ch] break-words text-sm leading-relaxed">
                        {quiz.description}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 lg:shrink-0">
                    <Link
                      href={`/dashboard/class/${classCode}/meeting/${meetingId}/quizzes/${quiz.id}/edit`}
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                        "shadow-2xs",
                      )}
                    >
                      <HugeiconsIcon
                        icon={PencilEdit01Icon}
                        strokeWidth={1.75}
                        data-icon="inline-start"
                        aria-hidden="true"
                      />
                      Edit
                    </Link>
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`More actions for ${quiz.title}`}
                          />
                        }
                      >
                        <HugeiconsIcon
                          icon={MoreHorizontalIcon}
                          size={14}
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-40">
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => setDeletingQuiz(quiz)}
                        >
                          <HugeiconsIcon
                            icon={Delete01Icon}
                            size={14}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          Delete quiz
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      <AlertDialog
        open={deletingQuiz !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeletingQuiz(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete &ldquo;{deletingQuiz?.title}&rdquo;?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This removes the quiz and any recorded student attempts from this
              meeting.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              {isDeleting ? "Deleting…" : "Delete quiz"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
