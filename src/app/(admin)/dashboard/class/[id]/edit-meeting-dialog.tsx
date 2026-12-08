"use client";

import { DocumentAttachmentIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  findFileByHashAction,
  updateMeetingAction,
} from "@/app/actions/meeting";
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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { MeetingStatus } from "@/generated/prisma/client";
import compressPdf from "@/lib/compress-pdf";
import generateFileHash from "@/lib/hash-file";
import uploadToR2 from "@/lib/upload-to-r2";
import type { MeetingListItem } from "./meeting-list";

const STATUS_OPTIONS: readonly { value: MeetingStatus; label: string }[] = [
  { value: "UPCOMING", label: "Upcoming" },
  { value: "ONGOING", label: "Ongoing" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

export function toLocalDateTimeInputValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function filenameFromUrl(fileUrl: string): string {
  try {
    const pathname = new URL(fileUrl).pathname;
    const segment = pathname.split("/").filter(Boolean).pop();
    return segment ? decodeURIComponent(segment) : "Attached PDF";
  } catch {
    return "Attached PDF";
  }
}

function EditMeetingForm({
  meeting,
  classCode,
  onClose,
}: {
  meeting: MeetingListItem;
  classCode: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const topicRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);

  const [topic, setTopic] = useState(meeting.topic);
  const [scheduledAt, setScheduledAt] = useState(() =>
    toLocalDateTimeInputValue(meeting.scheduledAt),
  );
  const [status, setStatus] = useState<MeetingStatus>(meeting.status);
  const [description, setDescription] = useState(meeting.description ?? "");
  const [replacementFile, setReplacementFile] = useState<File | null>(null);
  const [invalidField, setInvalidField] = useState<"topic" | "date" | null>(
    null,
  );
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!topic.trim()) {
      setInvalidField("topic");
      setError("Enter a topic name");
      topicRef.current?.focus();
      return;
    }

    const parsedDate = new Date(scheduledAt);
    if (!scheduledAt || Number.isNaN(parsedDate.getTime())) {
      setInvalidField("date");
      setError("Enter a valid date and time");
      dateRef.current?.focus();
      return;
    }

    setInvalidField(null);
    setError("");

    startTransition(async () => {
      try {
        let nextFileUrl: string | undefined;
        let nextFileHash: string | undefined;

        if (replacementFile && replacementFile.size > 0) {
          const contentHash = await generateFileHash(replacementFile);
          nextFileHash = `balanced:${contentHash}`;
          const { fileUrl: existingUrl } =
            await findFileByHashAction(nextFileHash);
          if (existingUrl) {
            nextFileUrl = existingUrl;
          } else {
            const blob = await compressPdf(replacementFile, {
              preset: "balanced",
            }).catch(() => replacementFile);
            nextFileUrl = await uploadToR2(blob, replacementFile.name);
          }
        }

        const result = await updateMeetingAction({
          classCode,
          meetingId: meeting.id,
          topic: topic.trim(),
          description: description.trim() || null,
          scheduledAt: parsedDate.toISOString(),
          status,
          ...(nextFileUrl
            ? { fileUrl: nextFileUrl, fileHash: nextFileHash ?? null }
            : {}),
        });

        if (result.error) {
          setError(result.error);
          toast.error(result.error);
          return;
        }

        toast.success("Meeting updated");
        onClose();
        router.refresh();
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to update meeting";
        setError(message);
        toast.error(message);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="edit-meeting-topic">Topic</Label>
        <Input
          ref={topicRef}
          id="edit-meeting-topic"
          value={topic}
          autoFocus
          aria-invalid={invalidField === "topic" || undefined}
          aria-describedby={
            invalidField === "topic" ? "edit-meeting-error" : undefined
          }
          onChange={(event) => {
            setTopic(event.target.value);
            if (invalidField === "topic") {
              setInvalidField(null);
              setError("");
            }
          }}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="edit-meeting-date">Schedule</Label>
          <Input
            ref={dateRef}
            id="edit-meeting-date"
            type="datetime-local"
            value={scheduledAt}
            aria-invalid={invalidField === "date" || undefined}
            aria-describedby={
              invalidField === "date" ? "edit-meeting-error" : undefined
            }
            onChange={(event) => {
              setScheduledAt(event.target.value);
              if (invalidField === "date") {
                setInvalidField(null);
                setError("");
              }
            }}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="edit-meeting-status">Status</Label>
          <Select
            items={STATUS_OPTIONS}
            value={status}
            onValueChange={(value) => {
              if (value) setStatus(value as MeetingStatus);
            }}
          >
            <SelectTrigger id="edit-meeting-status" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {STATUS_OPTIONS.map((option) => (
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
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="edit-meeting-description">Notes / description</Label>
        <Textarea
          id="edit-meeting-description"
          rows={4}
          placeholder="Add session notes or a summary…"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm leading-none font-medium">Material PDF</span>
        {meeting.fileUrl && !replacementFile && (
          <div className="border-border bg-muted/30 flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs">
            <span className="text-muted-foreground flex min-w-0 items-center gap-1.5 truncate">
              <HugeiconsIcon
                icon={DocumentAttachmentIcon}
                size={14}
                strokeWidth={2}
                aria-hidden="true"
              />
              <span className="truncate">
                {filenameFromUrl(meeting.fileUrl)}
              </span>
            </span>
            <a
              href={meeting.fileUrl}
              target="_blank"
              rel="noreferrer"
              className="text-primary shrink-0 font-medium hover:underline"
            >
              Open
            </a>
          </div>
        )}
        <div className="relative">
          <Input
            id="edit-meeting-file"
            type="file"
            accept="application/pdf"
            className="peer sr-only"
            onChange={(event) =>
              setReplacementFile(event.target.files?.[0] ?? null)
            }
          />
          <Label
            htmlFor="edit-meeting-file"
            className="border-border hover:bg-muted/40 peer-focus-visible:border-ring peer-focus-visible:ring-ring/50 flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs font-normal transition-colors duration-150 peer-focus-visible:ring-3"
          >
            <span className="text-muted-foreground truncate">
              {replacementFile
                ? replacementFile.name
                : "Replace PDF material (optional)…"}
            </span>
            <span className="border-border bg-background shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium text-foreground">
              Browse
            </span>
          </Label>
        </div>
      </div>

      {error && (
        <p
          id="edit-meeting-error"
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
          {isPending ? "Saving…" : "Save changes"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export default function EditMeetingDialog({
  meeting,
  classCode,
  open,
  onOpenChange,
}: {
  meeting: MeetingListItem | null;
  classCode: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit meeting</DialogTitle>
          <DialogDescription>
            Update the topic, schedule, status, notes, or attached PDF.
          </DialogDescription>
        </DialogHeader>
        {meeting && (
          <EditMeetingForm
            key={`${meeting.id}-${open ? "open" : "closed"}`}
            meeting={meeting}
            classCode={classCode}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
