"use client";

import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { classColorTokens } from "./schedule-colors";
import { dayKey } from "./schedule-gantt";

export type ScheduleMeeting = {
  id: number;
  topic: string;
  className: string;
  scheduledAt: string;
  classCode?: string;
  status?: string;
};

const WEEKDAY_HEADERS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export default function ScheduleCalendar({
  meetings,
  selectedDate,
  onSelectDate,
}: {
  meetings: ScheduleMeeting[];
  selectedDate?: string;
  onSelectDate?: (dayKey: string) => void;
}) {
  const now = new Date();
  const today = dayKey(now);
  const [cursor, setCursor] = useState({
    year: now.getFullYear(),
    month: now.getMonth(),
  });
  const [internalSelected, setInternalSelected] = useState(today);
  const selected = selectedDate ?? internalSelected;

  useEffect(() => {
    if (!selectedDate) return;
    const parsed = new Date(`${selectedDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return;
    setCursor((current) =>
      current.year === parsed.getFullYear() &&
      current.month === parsed.getMonth()
        ? current
        : { year: parsed.getFullYear(), month: parsed.getMonth() },
    );
  }, [selectedDate]);

  function selectDay(key: string) {
    if (onSelectDate) {
      onSelectDate(key);
    } else {
      setInternalSelected(key);
    }
  }

  const byDay = useMemo(() => {
    const map = new Map<string, ScheduleMeeting[]>();
    for (const meeting of meetings) {
      const key = dayKey(new Date(meeting.scheduledAt));
      const list = map.get(key) ?? [];
      list.push(meeting);
      map.set(key, list);
    }
    for (const list of map.values()) {
      list.sort(
        (a, b) =>
          new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
      );
    }
    return map;
  }, [meetings]);

  const cells = useMemo(() => {
    const first = new Date(cursor.year, cursor.month, 1);
    const leading = (first.getDay() + 6) % 7;
    const count = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const prevCount = new Date(cursor.year, cursor.month, 0).getDate();
    const items: { key: string; date: Date | null }[] = [];
    for (let index = 0; index < leading; index++) {
      items.push({
        key: `blank-${dayKey(new Date(cursor.year, cursor.month - 1, prevCount - leading + 1 + index))}`,
        date: null,
      });
    }
    for (let day = 1; day <= count; day++) {
      const date = new Date(cursor.year, cursor.month, day);
      items.push({ key: dayKey(date), date });
    }
    return items;
  }, [cursor]);

  const selectedMeetings = byDay.get(selected) ?? [];
  const monthLabel = new Date(cursor.year, cursor.month, 1).toLocaleDateString(
    "en-GB",
    { month: "long", year: "numeric" },
  );

  function moveMonth(delta: number) {
    setCursor((current) => {
      const date = new Date(current.year, current.month + delta, 1);
      return { year: date.getFullYear(), month: date.getMonth() };
    });
  }

  return (
    <section
      aria-label="Schedule calendar"
      className="flex min-h-0 flex-col bg-muted/15 p-4 lg:h-full"
    >
      <div className="flex shrink-0 items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-tight text-foreground">
          {monthLabel}
        </h2>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => moveMonth(-1)}
            className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring inline-flex size-7 items-center justify-center rounded-md transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={2} />
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => moveMonth(1)}
            className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring inline-flex size-7 items-center justify-center rounded-md transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
          >
            <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={2} />
          </button>
        </div>
      </div>

      <div className="mt-3 grid shrink-0 grid-cols-7 gap-1">
        {WEEKDAY_HEADERS.map((label) => (
          <p
            key={label}
            className="text-muted-foreground pb-1 text-center text-[11px] font-medium"
          >
            {label}
          </p>
        ))}
        {cells.map(({ key: cellKey, date }) => {
          if (!date) {
            return <span key={cellKey} className="h-8" />;
          }
          const key = dayKey(date);
          const count = byDay.get(key)?.length ?? 0;
          const isToday = key === today;
          const isSelected = key === selected;
          const dotCount = Math.min(count, 3);
          return (
            <button
              key={key}
              type="button"
              onClick={() => selectDay(key)}
              aria-pressed={isSelected}
              aria-label={`${date.getDate()}${count > 0 ? `, ${count} scheduled` : ""}`}
              className={`focus-visible:ring-ring flex h-8 w-full flex-col items-center justify-center gap-0.5 rounded-lg text-xs tabular-nums transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none ${
                isSelected
                  ? "bg-primary text-primary-foreground font-semibold shadow-2xs"
                  : isToday
                    ? "bg-primary/10 text-primary font-semibold ring-1 ring-inset ring-primary/25 hover:bg-primary/15"
                    : "text-foreground/85 hover:bg-muted"
              }`}
            >
              <span className="leading-none">{date.getDate()}</span>
              <span
                className="flex h-1 items-center gap-0.5"
                aria-hidden="true"
              >
                {["dot-1", "dot-2", "dot-3"].slice(0, dotCount).map((dotId) => (
                  <span
                    key={dotId}
                    className={`size-1 rounded-full ${
                      isSelected ? "bg-primary-foreground/90" : "bg-primary"
                    }`}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <div className="border-border/80 mt-4 flex min-h-0 flex-1 flex-col border-t pt-3">
        <div className="flex shrink-0 items-center justify-between gap-2">
          <p className="text-xs font-semibold text-foreground">
            {new Date(`${selected}T00:00:00`).toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "short",
            })}
          </p>
          <span className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums">
            {selectedMeetings.length}
          </span>
        </div>
        {selectedMeetings.length === 0 ? (
          <p className="text-muted-foreground py-3 text-xs">
            No meetings this day.
          </p>
        ) : (
          <ul className="mt-2 flex max-h-52 min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto overscroll-contain lg:max-h-none">
            {selectedMeetings.map((meeting) => {
              const tokens = classColorTokens(meeting.className);
              const timeLabel = new Date(
                meeting.scheduledAt,
              ).toLocaleTimeString("en-GB", {
                hour: "numeric",
                minute: "2-digit",
                hour12: true,
              });
              const rowBody = (
                <>
                  <span
                    aria-hidden="true"
                    className={`w-[3px] shrink-0 self-stretch rounded-full ${tokens.accent}`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-muted-foreground text-[11px] leading-tight font-medium tabular-nums">
                      {timeLabel}
                    </p>
                    <span className="block truncate text-xs font-medium text-foreground">
                      {meeting.topic} · {meeting.className}
                    </span>
                  </div>
                </>
              );

              return (
                <li
                  key={meeting.id}
                  title={`${meeting.topic} · ${meeting.className}`}
                >
                  {meeting.classCode ? (
                    <Link
                      href={`/dashboard/class/${meeting.classCode}`}
                      className="border-border/70 bg-background hover:bg-muted/60 focus-visible:ring-ring flex items-center gap-2.5 rounded-lg border px-2.5 py-2 transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
                    >
                      {rowBody}
                    </Link>
                  ) : (
                    <div className="border-border/70 bg-background flex items-center gap-2.5 rounded-lg border px-2.5 py-2">
                      {rowBody}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
