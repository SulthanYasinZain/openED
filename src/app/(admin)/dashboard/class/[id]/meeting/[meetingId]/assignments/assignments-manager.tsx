"use client";

import {
  ArrowDown01Icon,
  Calendar01Icon,
  Cancel01Icon,
  Delete01Icon,
  MoreHorizontalIcon,
  PencilEdit01Icon,
  PlusSignIcon,
  Search01Icon,
  Task01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import Markdown from "react-markdown";
import { toast } from "sonner";
import { deleteAssignmentAction } from "@/app/actions/assignment";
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
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  type AssignmentDueStatus,
  resolveAssignmentStatus,
} from "@/lib/assignment";
import AssignmentDialog from "./assignment-dialog";

export interface AssignmentItem {
  id: number;
  title: string;
  description: string | null;
  instructions: string | null;
  dueDate: string | null;
  maxScore: number;
  submissionCount: number;
  createdAt: string;
}

type StatusFilter = "ALL" | AssignmentDueStatus;

const STATUS_FILTERS: readonly { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "OPEN", label: "Open" },
  { value: "PAST_DUE", label: "Past due" },
  { value: "NO_DUE_DATE", label: "No due date" },
];

const STATUS_META: Record<
  AssignmentDueStatus,
  { label: string; dot: string; badge: string }
> = {
  OPEN: {
    label: "Open",
    dot: "bg-blue-600",
    badge:
      "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/70 dark:bg-blue-950/50 dark:text-blue-300",
  },
  PAST_DUE: {
    label: "Past due",
    dot: "bg-amber-600",
    badge:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/70 dark:bg-amber-950/50 dark:text-amber-300",
  },
  NO_DUE_DATE: {
    label: "No due date",
    dot: "bg-stone-500",
    badge:
      "border-border bg-muted text-muted-foreground dark:border-border dark:bg-muted",
  },
};

export default function AssignmentsManager({
  classCode,
  meetingId,
  topic,
  className,
  scheduledAt,
  dateLabel,
  timeLabel,
  studentCount,
  assignments,
}: {
  classCode: string;
  meetingId: number;
  topic: string;
  className: string;
  scheduledAt: string;
  dateLabel: string;
  timeLabel: string;
  studentCount: number;
  assignments: AssignmentItem[];
}) {
  const router = useRouter();
  const [now, setNow] = useState(() => new Date());
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [query, setQuery] = useState("");
  const [expandedInstructions, setExpandedInstructions] = useState<number[]>(
    [],
  );
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] =
    useState<AssignmentItem | null>(null);
  const [deletingAssignment, setDeletingAssignment] =
    useState<AssignmentItem | null>(null);
  const [isDeleting, startDelete] = useTransition();

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const resolvedAssignments = useMemo(
    () =>
      assignments.map((item) => ({
        item,
        dueStatus: resolveAssignmentStatus(item.dueDate, now),
      })),
    [assignments, now],
  );

  const counts = useMemo(() => {
    const result: Record<StatusFilter, number> = {
      ALL: resolvedAssignments.length,
      OPEN: 0,
      PAST_DUE: 0,
      NO_DUE_DATE: 0,
    };
    for (const entry of resolvedAssignments) {
      result[entry.dueStatus] += 1;
    }
    return result;
  }, [resolvedAssignments]);

  const filtered = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    return resolvedAssignments.filter(({ item, dueStatus }) => {
      if (statusFilter !== "ALL" && dueStatus !== statusFilter) {
        return false;
      }
      if (!trimmed) return true;
      return (
        item.title.toLowerCase().includes(trimmed) ||
        (item.description?.toLowerCase().includes(trimmed) ?? false) ||
        (item.instructions?.toLowerCase().includes(trimmed) ?? false)
      );
    });
  }, [resolvedAssignments, statusFilter, query]);

  function openCreateDialog() {
    setEditingAssignment(null);
    setDialogOpen(true);
  }

  function openEditDialog(item: AssignmentItem) {
    setEditingAssignment(item);
    setDialogOpen(true);
  }

  function toggleInstructions(homeworkId: number) {
    setExpandedInstructions((current) =>
      current.includes(homeworkId)
        ? current.filter((id) => id !== homeworkId)
        : [...current, homeworkId],
    );
  }

  function handleConfirmDelete() {
    if (!deletingAssignment) return;
    const target = deletingAssignment;
    startDelete(async () => {
      const result = await deleteAssignmentAction({
        classCode,
        meetingId,
        homeworkId: target.id,
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(`Deleted "${target.title}"`);
      setDeletingAssignment(null);
      router.refresh();
    });
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Assignments</h1>
          <p className="text-muted-foreground mt-1.5 text-sm">
            Manage homework tasks for{" "}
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
        <Button type="button" onClick={openCreateDialog} className="shrink-0">
          <HugeiconsIcon
            icon={PlusSignIcon}
            strokeWidth={2}
            data-icon="inline-start"
            aria-hidden="true"
          />
          Add assignment
        </Button>
      </div>

      {assignments.length === 0 ? (
        <div className="border-border bg-card mt-6 flex flex-col items-center justify-center gap-2 rounded-xl border px-6 py-16 text-center">
          <span className="bg-muted text-muted-foreground flex size-10 items-center justify-center rounded-full">
            <HugeiconsIcon
              icon={Task01Icon}
              size={18}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </span>
          <p className="text-sm font-medium text-foreground">
            No assignments yet
          </p>
          <p className="text-muted-foreground max-w-sm text-xs">
            Add an assignment with instructions, a due date, and a max score for
            students in this session.
          </p>
          <Button
            type="button"
            size="sm"
            className="mt-2"
            onClick={openCreateDialog}
          >
            <HugeiconsIcon
              icon={PlusSignIcon}
              strokeWidth={2}
              data-icon="inline-start"
              aria-hidden="true"
            />
            Add assignment
          </Button>
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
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
                aria-label="Search assignments"
                placeholder="Search assignments…"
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
                No assignments match your filters.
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
              {filtered.map(({ item, dueStatus }) => {
                const statusMeta = STATUS_META[dueStatus];
                const due = item.dueDate ? new Date(item.dueDate) : null;
                const isOpen = expandedInstructions.includes(item.id);

                return (
                  <article
                    key={item.id}
                    className="hover:bg-muted/20 flex flex-col gap-4 px-5 py-4 transition-colors duration-150 lg:flex-row lg:items-start lg:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="break-words text-sm font-semibold text-foreground">
                          {item.title}
                        </h2>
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
                        <span>
                          {due
                            ? `Due ${due.toLocaleDateString("en-GB", {
                                weekday: "short",
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })} · ${due.toLocaleTimeString("en-GB", {
                                hour: "2-digit",
                                minute: "2-digit",
                                hour12: false,
                              })}`
                            : "No due date"}
                        </span>
                        <span aria-hidden="true" className="text-border">
                          ·
                        </span>
                        <span>Max {item.maxScore} pts</span>
                        {studentCount > 0 && (
                          <>
                            <span aria-hidden="true" className="text-border">
                              ·
                            </span>
                            <span>
                              {item.submissionCount}/{studentCount} submitted
                            </span>
                          </>
                        )}
                      </div>

                      {item.description && (
                        <p className="text-muted-foreground mt-2 max-w-[68ch] break-words text-sm leading-relaxed">
                          {item.description}
                        </p>
                      )}

                      {item.instructions && (
                        <div className="mt-2">
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => toggleInstructions(item.id)}
                            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring inline-flex items-center gap-1 rounded text-xs font-medium transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
                          >
                            <span>
                              {isOpen
                                ? "Hide instructions"
                                : "Show instructions"}
                            </span>
                            <HugeiconsIcon
                              icon={ArrowDown01Icon}
                              size={12}
                              strokeWidth={2}
                              aria-hidden="true"
                              className={`transition-transform duration-150 ${
                                isOpen ? "rotate-180" : ""
                              }`}
                            />
                          </button>
                          {isOpen && (
                            <div className="border-border/80 bg-muted/25 text-muted-foreground mt-2 max-w-[68ch] rounded-lg border px-3.5 py-2.5 text-sm leading-relaxed [&_ol]:list-decimal [&_ol]:pl-5 [&_p+p]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
                              <Markdown>{item.instructions}</Markdown>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 lg:shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="shadow-2xs"
                        onClick={() => openEditDialog(item)}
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
                              aria-label={`More actions for ${item.title}`}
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
                        <DropdownMenuContent align="end" className="w-44">
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => setDeletingAssignment(item)}
                          >
                            <HugeiconsIcon
                              icon={Delete01Icon}
                              size={14}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            Delete assignment
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      <AssignmentDialog
        assignment={editingAssignment}
        classCode={classCode}
        meetingId={meetingId}
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingAssignment(null);
        }}
      />

      <AlertDialog
        open={deletingAssignment !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeletingAssignment(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete &ldquo;{deletingAssignment?.title}&rdquo;?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This removes the assignment and any student submissions attached
              to it from this meeting.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              {isDeleting ? "Deleting…" : "Delete assignment"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
