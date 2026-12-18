"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createAssignmentAction,
  updateAssignmentAction,
} from "@/app/actions/assignment";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toLocalDateTimeInputValue } from "@/lib/utils";
import type { AssignmentItem } from "./assignments-manager";

type InvalidField = "title" | "dueDate" | "maxScore" | null;

function AssignmentForm({
  assignment,
  classCode,
  meetingId,
  onClose,
}: {
  assignment: AssignmentItem | null;
  classCode: string;
  meetingId: number;
  onClose: () => void;
}) {
  const router = useRouter();
  const isEditing = assignment !== null;
  const titleRef = useRef<HTMLInputElement>(null);
  const dueDateRef = useRef<HTMLInputElement>(null);
  const maxScoreRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(assignment?.title ?? "");
  const [dueDate, setDueDate] = useState(() =>
    assignment?.dueDate ? toLocalDateTimeInputValue(assignment.dueDate) : "",
  );
  const [maxScore, setMaxScore] = useState(
    assignment ? String(assignment.maxScore) : "100",
  );
  const [description, setDescription] = useState(assignment?.description ?? "");
  const [instructions, setInstructions] = useState(
    assignment?.instructions ?? "",
  );
  const [invalidField, setInvalidField] = useState<InvalidField>(null);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!title.trim()) {
      setInvalidField("title");
      setError("Enter an assignment title.");
      titleRef.current?.focus();
      return;
    }

    let dueDateIso: string | null = null;
    if (dueDate) {
      const parsed = new Date(dueDate);
      if (Number.isNaN(parsed.getTime())) {
        setInvalidField("dueDate");
        setError("Enter a valid due date and time.");
        dueDateRef.current?.focus();
        return;
      }
      dueDateIso = parsed.toISOString();
    }

    const numericScore = Number(maxScore);
    if (
      !maxScore.trim() ||
      !Number.isFinite(numericScore) ||
      numericScore <= 0 ||
      numericScore > 999.99 ||
      Math.round(numericScore * 100) !== numericScore * 100
    ) {
      setInvalidField("maxScore");
      setError("Enter a max score between 0.01 and 999.99.");
      maxScoreRef.current?.focus();
      return;
    }

    setInvalidField(null);
    setError("");

    startTransition(async () => {
      try {
        const payload = {
          classCode,
          meetingId,
          title: title.trim(),
          description: description.trim() || null,
          instructions: instructions.trim() || null,
          dueDate: dueDateIso,
          maxScore: numericScore,
        };

        const result = isEditing
          ? await updateAssignmentAction({
              ...payload,
              homeworkId: assignment.id,
            })
          : await createAssignmentAction(payload);

        if (result.error) {
          setError(result.error);
          toast.error(result.error);
          return;
        }

        toast.success(isEditing ? "Assignment updated" : "Assignment created");
        onClose();
        router.refresh();
      } catch {
        const message = isEditing
          ? "Unable to update assignment. Try again."
          : "Unable to create assignment. Try again.";
        setError(message);
        toast.error(message);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="assignment-title">Title</Label>
        <Input
          ref={titleRef}
          id="assignment-title"
          value={title}
          maxLength={150}
          autoFocus
          placeholder="e.g. Build a line-following algorithm"
          aria-invalid={invalidField === "title" || undefined}
          aria-describedby={
            invalidField === "title" ? "assignment-form-error" : undefined
          }
          className="text-base md:text-sm"
          onChange={(event) => {
            setTitle(event.target.value);
            if (invalidField === "title") {
              setInvalidField(null);
              setError("");
            }
          }}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="assignment-due-date">Due date</Label>
            {dueDate && (
              <button
                type="button"
                onClick={() => {
                  setDueDate("");
                  if (invalidField === "dueDate") {
                    setInvalidField(null);
                    setError("");
                  }
                }}
                className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded text-xs focus-visible:ring-2 focus-visible:outline-none"
              >
                Clear
              </button>
            )}
          </div>
          <Input
            ref={dueDateRef}
            id="assignment-due-date"
            type="datetime-local"
            value={dueDate}
            aria-invalid={invalidField === "dueDate" || undefined}
            aria-describedby={
              invalidField === "dueDate" ? "assignment-form-error" : undefined
            }
            className="text-base md:text-sm"
            onChange={(event) => {
              setDueDate(event.target.value);
              if (invalidField === "dueDate") {
                setInvalidField(null);
                setError("");
              }
            }}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="assignment-max-score">Max score</Label>
          <Input
            ref={maxScoreRef}
            id="assignment-max-score"
            type="number"
            min={0.01}
            max={999.99}
            step="0.01"
            value={maxScore}
            aria-invalid={invalidField === "maxScore" || undefined}
            aria-describedby={
              invalidField === "maxScore" ? "assignment-form-error" : undefined
            }
            className="text-base tabular-nums md:text-sm"
            onChange={(event) => {
              setMaxScore(event.target.value);
              if (invalidField === "maxScore") {
                setInvalidField(null);
                setError("");
              }
            }}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="assignment-description">Description</Label>
        <Textarea
          id="assignment-description"
          rows={2}
          maxLength={1000}
          placeholder="Brief overview shown in the assignment list…"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="assignment-instructions">Instructions</Label>
        <Textarea
          id="assignment-instructions"
          rows={5}
          maxLength={10000}
          placeholder="Step-by-step instructions, deliverables, or grading rubric…"
          value={instructions}
          onChange={(event) => setInstructions(event.target.value)}
        />
      </div>

      {error && (
        <p
          id="assignment-form-error"
          role="alert"
          className="text-destructive text-sm"
        >
          {error}
        </p>
      )}

      <DialogFooter className="mt-2">
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending
            ? "Saving…"
            : isEditing
              ? "Save changes"
              : "Create assignment"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export default function AssignmentDialog({
  assignment,
  classCode,
  meetingId,
  open,
  onOpenChange,
}: {
  assignment: AssignmentItem | null;
  classCode: string;
  meetingId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const isEditing = assignment !== null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit assignment" : "Add assignment"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the title, due date, max score, or instructions."
              : "Set the title, due date, max score, and student instructions for this meeting."}
          </DialogDescription>
        </DialogHeader>
        <AssignmentForm
          key={`${assignment?.id ?? "new"}-${open ? "open" : "closed"}`}
          assignment={assignment}
          classCode={classCode}
          meetingId={meetingId}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
