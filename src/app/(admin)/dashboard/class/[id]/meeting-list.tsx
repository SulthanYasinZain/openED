"use client";

import {
  ArrowDown01Icon,
  BookOpen01Icon,
  Calendar03Icon,
  Cancel01Icon,
  Clock01Icon,
  Delete01Icon,
  DocumentAttachmentIcon,
  MoreHorizontalIcon,
  PencilEdit01Icon,
  PlusSignIcon,
  Quiz02Icon,
  Search01Icon,
  Task01Icon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import Markdown from "react-markdown";
import { toast } from "sonner";
import { deleteMeetingAction } from "@/app/actions/meeting";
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
import type { MeetingStatus } from "@/generated/prisma/client";
import { cn } from "@/lib/utils";
import EditMeetingDialog from "./edit-meeting-dialog";

export interface MeetingListItem {
  id: number;
  topic: string;
  description: string | null;
  fileUrl: string | null;
  scheduledAt: string;
  status: MeetingStatus;
  attendanceCount: number;
  gradeCount: number;
  assignmentCount?: number;
  quizCount?: number;
}

const MEETING_DURATION_MS = 60 * 60 * 1000;

function localDayStamp(date: Date): number {
  return (
    date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate()
  );
}

export function resolveMeetingStatus(
  status: MeetingStatus,
  scheduledAt: string,
  now: Date = new Date(),
): MeetingStatus {
  if (status === "CANCELLED" || status === "COMPLETED") {
    return status;
  }

  const start = new Date(scheduledAt);
  if (Number.isNaN(start.getTime())) {
    return status;
  }

  const startDay = localDayStamp(start);
  const today = localDayStamp(now);

  if (startDay > today) return "UPCOMING";
  if (startDay < today) return "COMPLETED";

  const nowMs = now.getTime();
  const startMs = start.getTime();
  if (nowMs < startMs) return "UPCOMING";
  if (nowMs < startMs + MEETING_DURATION_MS) return "ONGOING";
  return "COMPLETED";
}

type StatusFilter = "ALL" | MeetingStatus;

const STATUS_FILTERS: readonly { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "UPCOMING", label: "Upcoming" },
  { value: "ONGOING", label: "Ongoing" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

const STATUS_META: Record<
  MeetingStatus,
  { label: string; dot: string; badge: string }
> = {
  UPCOMING: {
    label: "Upcoming",
    dot: "bg-blue-600",
    badge:
      "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/70 dark:bg-blue-950/50 dark:text-blue-300",
  },
  ONGOING: {
    label: "Ongoing",
    dot: "bg-emerald-600",
    badge:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-300",
  },
  COMPLETED: {
    label: "Completed",
    dot: "bg-stone-500",
    badge:
      "border-border bg-muted text-muted-foreground dark:border-border dark:bg-muted",
  },
  CANCELLED: {
    label: "Cancelled",
    dot: "bg-rose-600",
    badge:
      "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-300",
  },
};

export default function MeetingList({
  meetings,
  classCode,
  studentCount,
}: {
  meetings: MeetingListItem[];
  classCode: string;
  studentCount: number;
}) {
  const router = useRouter();
  const [now, setNow] = useState(() => new Date());
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [query, setQuery] = useState("");
  const [expandedNotes, setExpandedNotes] = useState<number[]>([]);
  const [editingMeeting, setEditingMeeting] = useState<MeetingListItem | null>(
    null,
  );
  const [deletingMeeting, setDeletingMeeting] =
    useState<MeetingListItem | null>(null);
  const [isDeleting, startDelete] = useTransition();

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const resolvedMeetings = useMemo(
    () =>
      meetings.map((meeting) => ({
        meeting,
        effectiveStatus: resolveMeetingStatus(
          meeting.status,
          meeting.scheduledAt,
          now,
        ),
      })),
    [meetings, now],
  );

  const counts = useMemo(() => {
    const result: Record<StatusFilter, number> = {
      ALL: resolvedMeetings.length,
      UPCOMING: 0,
      ONGOING: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    };
    for (const item of resolvedMeetings) {
      result[item.effectiveStatus] += 1;
    }
    return result;
  }, [resolvedMeetings]);

  const filtered = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    return resolvedMeetings.filter(({ meeting, effectiveStatus }) => {
      if (statusFilter !== "ALL" && effectiveStatus !== statusFilter) {
        return false;
      }
      if (!trimmed) return true;
      return (
        meeting.topic.toLowerCase().includes(trimmed) ||
        (meeting.description?.toLowerCase().includes(trimmed) ?? false)
      );
    });
  }, [resolvedMeetings, statusFilter, query]);

  function toggleNotes(meetingId: number) {
    setExpandedNotes((current) =>
      current.includes(meetingId)
        ? current.filter((id) => id !== meetingId)
        : [...current, meetingId],
    );
  }

  function handleConfirmDelete() {
    if (!deletingMeeting) return;
    const target = deletingMeeting;
    startDelete(async () => {
      const result = await deleteMeetingAction(classCode, target.id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(`Deleted "${target.topic}"`);
      setDeletingMeeting(null);
      router.refresh();
    });
  }

  if (meetings.length === 0) {
    return (
      <div className="border-border bg-card mt-4 flex flex-col items-center justify-center gap-2 rounded-xl border px-6 py-16 text-center">
        <span className="bg-muted text-muted-foreground flex size-10 items-center justify-center rounded-full">
          <HugeiconsIcon
            icon={Calendar03Icon}
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </span>
        <p className="text-sm font-medium text-foreground">No meetings yet</p>
        <p className="text-muted-foreground max-w-sm text-xs">
          Create your first meeting to attach materials, track attendance, and
          record grades.
        </p>
        <Link
          href={`/dashboard/class/${classCode}/create`}
          className={cn(buttonVariants({ size: "sm" }), "mt-2")}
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
    );
  }

  return (
    <>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="border-border bg-muted/40 inline-flex flex-wrap items-center gap-0.5 rounded-lg border p-0.5">
          {STATUS_FILTERS.map((filter) => {
            const active = statusFilter === filter.value;
            return (
              <button
                key={filter.value}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(filter.value)}
                className={`focus-visible:ring-ring inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none ${
                  active
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <span>{filter.label}</span>
                <span className="text-muted-foreground text-xs tabular-nums">
                  {counts[filter.value]}
                </span>
              </button>
            );
          })}
        </div>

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
            aria-label="Search meetings"
            placeholder="Search meetings…"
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
            No meetings match your filters.
          </p>
          <p className="text-muted-foreground text-xs">
            Try switching the status tab or clearing your search query.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-1"
            onClick={() => {
              setStatusFilter("ALL");
              setQuery("");
            }}
          >
            Clear filters
          </Button>
        </div>
      ) : (
        <div className="border-border bg-card mt-4 divide-y divide-border overflow-hidden rounded-xl border shadow-[0_1px_2px_0_oklch(0_0_0/0.03)]">
          {filtered.map(({ meeting, effectiveStatus }) => {
            const date = new Date(meeting.scheduledAt);
            const statusMeta = STATUS_META[effectiveStatus];
            const isNotesOpen = expandedNotes.includes(meeting.id);
            const weekday = date.toLocaleDateString("en-GB", {
              weekday: "short",
            });
            const showYear = date.getFullYear() !== now.getFullYear();

            return (
              <article
                key={meeting.id}
                className="hover:bg-muted/20 flex flex-col gap-4 px-5 py-4 transition-colors duration-150 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3.5">
                  <div
                    aria-hidden="true"
                    className="border-border/80 bg-muted/40 flex w-13 shrink-0 flex-col items-center rounded-lg border py-1.5"
                  >
                    <span className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
                      {date
                        .toLocaleDateString("en-GB", { month: "short" })
                        .replace(".", "")}
                    </span>
                    <span className="text-base leading-5 font-semibold tabular-nums text-foreground">
                      {date.getDate()}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="break-words text-sm font-semibold text-foreground">
                        {meeting.topic}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium ${statusMeta.badge}`}
                      >
                        <span
                          aria-hidden="true"
                          className={`size-1.5 rounded-full ${statusMeta.dot}`}
                        />
                        {statusMeta.label}
                      </span>
                    </div>

                    <div className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <HugeiconsIcon
                          icon={Clock01Icon}
                          size={13}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        {weekday}
                        {showYear ? ` ${date.getFullYear()}` : ""} ·{" "}
                        {date.toLocaleTimeString("en-GB", {
                          hour: "2-digit",
                          minute: "2-digit",
                          hour12: false,
                        })}
                      </span>
                      {studentCount > 0 && (
                        <>
                          <span aria-hidden="true" className="text-border">
                            ·
                          </span>
                          <span>
                            {meeting.attendanceCount}/{studentCount} attended
                          </span>
                          <span aria-hidden="true" className="text-border">
                            ·
                          </span>
                          <span>
                            {meeting.gradeCount}/{studentCount} graded
                          </span>
                        </>
                      )}
                      {(meeting.assignmentCount ?? 0) > 0 && (
                        <>
                          <span aria-hidden="true" className="text-border">
                            ·
                          </span>
                          <span>
                            {meeting.assignmentCount}{" "}
                            {meeting.assignmentCount === 1
                              ? "assignment"
                              : "assignments"}
                          </span>
                        </>
                      )}
                      {(meeting.quizCount ?? 0) > 0 && (
                        <>
                          <span aria-hidden="true" className="text-border">
                            ·
                          </span>
                          <span>
                            {meeting.quizCount}{" "}
                            {meeting.quizCount === 1 ? "quiz" : "quizzes"}
                          </span>
                        </>
                      )}
                    </div>

                    {meeting.description && (
                      <div className="mt-2">
                        <button
                          type="button"
                          aria-expanded={isNotesOpen}
                          onClick={() => toggleNotes(meeting.id)}
                          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring inline-flex items-center gap-1 rounded text-xs font-medium transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
                        >
                          <span>
                            {isNotesOpen ? "Hide notes" : "Show notes"}
                          </span>
                          <HugeiconsIcon
                            icon={ArrowDown01Icon}
                            size={12}
                            strokeWidth={2}
                            aria-hidden="true"
                            className={`transition-transform duration-150 ${
                              isNotesOpen ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                        {isNotesOpen && (
                          <div className="border-border/80 bg-muted/25 text-muted-foreground mt-2 max-w-[68ch] rounded-lg border px-3.5 py-2.5 text-sm leading-relaxed [&_ol]:list-decimal [&_ol]:pl-5 [&_p+p]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
                            <Markdown>{meeting.description}</Markdown>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pl-0 sm:pl-16 lg:shrink-0 lg:pl-0">
                  <Link
                    href={`/dashboard/class/${classCode}/meeting/${meeting.id}/attendance`}
                    className={cn(
                      buttonVariants({
                        variant: "outline",
                        size: "sm",
                      }),
                      "shadow-2xs",
                    )}
                  >
                    <HugeiconsIcon
                      icon={UserIcon}
                      strokeWidth={1.75}
                      data-icon="inline-start"
                      aria-hidden="true"
                    />
                    Attendance
                  </Link>
                  <Link
                    href={`/dashboard/class/${classCode}/meeting/${meeting.id}/grade`}
                    className={cn(
                      buttonVariants({
                        variant: "outline",
                        size: "sm",
                      }),
                      "shadow-2xs",
                    )}
                  >
                    <HugeiconsIcon
                      icon={BookOpen01Icon}
                      strokeWidth={1.75}
                      data-icon="inline-start"
                      aria-hidden="true"
                    />
                    Grade
                  </Link>
                  <Link
                    href={`/dashboard/class/${classCode}/meeting/${meeting.id}/assignments`}
                    className={cn(
                      buttonVariants({
                        variant: "outline",
                        size: "sm",
                      }),
                      "shadow-2xs",
                    )}
                  >
                    <HugeiconsIcon
                      icon={Task01Icon}
                      strokeWidth={1.75}
                      data-icon="inline-start"
                      aria-hidden="true"
                    />
                    Assignments
                  </Link>
                  <Link
                    href={`/dashboard/class/${classCode}/meeting/${meeting.id}/quizzes`}
                    className={cn(
                      buttonVariants({
                        variant: "outline",
                        size: "sm",
                      }),
                      "shadow-2xs",
                    )}
                  >
                    <HugeiconsIcon
                      icon={Quiz02Icon}
                      strokeWidth={1.75}
                      data-icon="inline-start"
                      aria-hidden="true"
                    />
                    Quizzes
                  </Link>
                  {meeting.fileUrl && (
                    <a
                      href={meeting.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={cn(
                        buttonVariants({
                          variant: "outline",
                          size: "sm",
                        }),
                        "shadow-2xs",
                      )}
                    >
                      <HugeiconsIcon
                        icon={DocumentAttachmentIcon}
                        strokeWidth={1.75}
                        data-icon="inline-start"
                        aria-hidden="true"
                      />
                      PDF
                    </a>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shadow-2xs"
                    onClick={() => setEditingMeeting(meeting)}
                  >
                    <HugeiconsIcon
                      icon={PencilEdit01Icon}
                      strokeWidth={1.75}
                      data-icon="inline-start"
                      aria-hidden="true"
                    />
                    Edit
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`More actions for ${meeting.topic}`}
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
                        onClick={() => setDeletingMeeting(meeting)}
                      >
                        <HugeiconsIcon
                          icon={Delete01Icon}
                          size={14}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        Delete meeting
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <EditMeetingDialog
        meeting={editingMeeting}
        classCode={classCode}
        open={editingMeeting !== null}
        onOpenChange={(open) => {
          if (!open) setEditingMeeting(null);
        }}
      />

      <AlertDialog
        open={deletingMeeting !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeletingMeeting(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete &ldquo;{deletingMeeting?.topic}&rdquo;?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This removes the meeting and its attached learning materials from
              this class. Existing attendance and grade records are preserved in
              history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              {isDeleting ? "Deleting…" : "Delete meeting"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
