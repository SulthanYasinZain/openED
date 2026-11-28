"use client";

import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Calendar03Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { ScheduleMeeting } from "./schedule-calendar";
import { classColorTokens } from "./schedule-colors";

export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function mondayOfWeek(date: Date): Date {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

function minutesOf(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

const HOUR_PX = 56;
const MEETING_MINUTES = 60;
const MIN_SPAN_HOURS = 6;

type Block = {
  meeting: ScheduleMeeting;
  top: number;
  height: number;
  lane: number;
  lanes: number;
};

export default function ScheduleGantt({
  meetings,
  selectedDate,
  onSelectDate,
  weekOffset: weekOffsetProp,
  onWeekOffsetChange,
}: {
  meetings: ScheduleMeeting[];
  selectedDate?: string;
  onSelectDate?: (dayKey: string) => void;
  weekOffset?: number;
  onWeekOffsetChange?: (offset: number) => void;
}) {
  const [internalWeekOffset, setInternalWeekOffset] = useState(0);
  const weekOffset = weekOffsetProp ?? internalWeekOffset;

  function setWeekOffset(updater: number | ((current: number) => number)) {
    const next = typeof updater === "function" ? updater(weekOffset) : updater;
    if (onWeekOffsetChange) {
      onWeekOffsetChange(next);
    } else {
      setInternalWeekOffset(next);
    }
  }

  const now = new Date();
  const today = dayKey(now);
  const currentMinutes = minutesOf(now);

  const days = useMemo(() => {
    const monday = mondayOfWeek(new Date());
    monday.setDate(monday.getDate() + weekOffset * 7);
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(monday);
      day.setDate(monday.getDate() + index);
      return day;
    });
  }, [weekOffset]);

  const weekMeetings = useMemo(
    () =>
      meetings
        .map((meeting) => ({
          meeting,
          date: new Date(meeting.scheduledAt),
        }))
        .filter(({ date }) => days.some((day) => dayKey(day) === dayKey(date))),
    [meetings, days],
  );

  const { startHour, endHour } = useMemo(() => {
    if (weekMeetings.length === 0) {
      return { startHour: 8, endHour: 14 };
    }
    const rawStart = Math.max(
      6,
      Math.floor(
        Math.min(...weekMeetings.map(({ date }) => minutesOf(date))) / 60,
      ),
    );
    const rawEnd = Math.min(
      22,
      Math.ceil(
        Math.max(
          ...weekMeetings.map(({ date }) => minutesOf(date) + MEETING_MINUTES),
        ) / 60,
      ),
    );
    let end = rawEnd;
    let start = rawStart;
    if (end - start < MIN_SPAN_HOURS) {
      end = Math.min(22, start + MIN_SPAN_HOURS);
      if (end - start < MIN_SPAN_HOURS) {
        start = Math.max(6, end - MIN_SPAN_HOURS);
      }
    }
    return { startHour: start, endHour: end };
  }, [weekMeetings]);

  const hours = useMemo(
    () =>
      Array.from({ length: endHour - startHour + 1 }, (_, i) => startHour + i),
    [startHour, endHour],
  );
  const gridHeight = (endHour - startHour) * HOUR_PX;

  const blocksByDay = useMemo(() => {
    const map = new Map<string, Block[]>();
    for (const day of days) {
      const key = dayKey(day);
      const dayMeetings = weekMeetings
        .filter(({ date }) => dayKey(date) === key)
        .sort((a, b) => a.date.getTime() - b.date.getTime());

      const blocks: Block[] = [];
      let cluster: { end: number; members: number[] } = {
        end: -1,
        members: [],
      };
      const clusters: { end: number; members: number[] }[] = [];
      for (const item of dayMeetings) {
        const start = minutesOf(item.date);
        if (start >= cluster.end) {
          cluster = { end: -1, members: [] };
          clusters.push(cluster);
        }
        const index = blocks.length;
        cluster.members.push(index);
        cluster.end = Math.max(cluster.end, start + MEETING_MINUTES);
        blocks.push({
          meeting: item.meeting,
          top: ((start - startHour * 60) / 60) * HOUR_PX,
          height: (MEETING_MINUTES / 60) * HOUR_PX - 4,
          lane: 0,
          lanes: 1,
        });
      }
      for (const group of clusters) {
        group.members.forEach((blockIndex, lane) => {
          blocks[blockIndex].lane = lane;
          blocks[blockIndex].lanes = group.members.length;
        });
      }
      map.set(key, blocks);
    }
    return map;
  }, [days, weekMeetings, startHour]);

  const rangeLabel = `${days[0].toLocaleDateString("en-GB", { day: "numeric", month: "short" })} – ${days[6].toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
  const totalCount = weekMeetings.length;
  const isViewingToday =
    weekOffset === 0 && (!selectedDate || selectedDate === today);
  const showNowLine =
    currentMinutes >= startHour * 60 && currentMinutes <= endHour * 60;
  const nowTop = ((currentMinutes - startHour * 60) / 60) * HOUR_PX;

  return (
    <section
      aria-label="Weekly schedule"
      className="flex min-h-0 min-w-0 flex-1 flex-col"
    >
      <div className="border-border/80 flex shrink-0 flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            {weekOffset === 0 ? "This week" : rangeLabel}
          </h2>
          {weekOffset === 0 && (
            <span className="text-muted-foreground text-xs">{rangeLabel}</span>
          )}
          <span className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums">
            {totalCount} {totalCount === 1 ? "meeting" : "meetings"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isViewingToday}
            onClick={() => {
              setWeekOffset(0);
              onSelectDate?.(today);
            }}
            className="border-border bg-background text-foreground hover:bg-muted focus-visible:ring-ring inline-flex h-8 items-center rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-45"
          >
            Today
          </button>
          <div className="border-border bg-muted/40 inline-flex items-center rounded-lg border p-0.5">
            <button
              type="button"
              aria-label="Previous week"
              onClick={() => setWeekOffset((offset) => offset - 1)}
              className="text-muted-foreground hover:bg-background hover:text-foreground focus-visible:ring-ring inline-flex size-7 items-center justify-center rounded-md transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={2} />
            </button>
            <button
              type="button"
              aria-label="Next week"
              onClick={() => setWeekOffset((offset) => offset + 1)}
              className="text-muted-foreground hover:bg-background hover:text-foreground focus-visible:ring-ring inline-flex size-7 items-center justify-center rounded-md transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
            >
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={14}
                strokeWidth={2}
              />
            </button>
          </div>
        </div>
      </div>

      <div className="flex h-[26rem] min-h-0 flex-col overflow-auto overscroll-contain lg:h-auto lg:flex-1">
        <div className="flex min-w-96 flex-1 flex-col">
          <div
            className={`border-border/80 sticky top-0 z-20 grid shrink-0 border-b bg-card ${
              totalCount > 0
                ? "grid-cols-[2.75rem_repeat(7,minmax(0,1fr))]"
                : "grid-cols-7"
            }`}
          >
            {totalCount > 0 && <div aria-hidden="true" />}
            {days.map((day) => {
              const key = dayKey(day);
              const isToday = key === today;
              const isSelected = selectedDate === key;
              const isWeekend = day.getDay() === 0 || day.getDay() === 6;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSelectDate?.(key)}
                  aria-pressed={selectedDate ? isSelected : undefined}
                  className={`border-border/60 focus-visible:ring-ring flex flex-col items-center gap-1 border-l py-2.5 transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none ${
                    totalCount === 0 ? "first:border-l-0" : ""
                  } ${
                    isWeekend ? "bg-muted/25" : ""
                  } ${onSelectDate ? "hover:bg-muted/50 cursor-pointer" : "cursor-default"}`}
                >
                  <span
                    className={`text-[11px] font-medium uppercase tracking-[0.04em] ${
                      isToday ? "text-primary" : "text-muted-foreground"
                    }`}
                  >
                    {day
                      .toLocaleDateString("en-GB", { weekday: "short" })
                      .replace(".", "")}
                  </span>
                  <span
                    className={`flex size-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums transition-colors duration-150 ${
                      isToday
                        ? "bg-primary text-primary-foreground shadow-2xs"
                        : isSelected
                          ? "bg-primary/15 text-primary ring-1 ring-inset ring-primary/30"
                          : "text-foreground"
                    }`}
                  >
                    {day.getDate()}
                  </span>
                </button>
              );
            })}
          </div>

          {totalCount > 0 ? (
            <div className="grid grid-cols-[2.75rem_repeat(7,minmax(0,1fr))] py-3">
              <div className="relative" style={{ height: gridHeight }}>
                {hours.map((hour) => (
                  <span
                    key={hour}
                    style={{ top: (hour - startHour) * HOUR_PX }}
                    className="text-muted-foreground absolute right-2 -translate-y-1/2 text-[11px] tabular-nums"
                  >
                    {new Date(2026, 0, 1, hour).toLocaleTimeString("en-GB", {
                      hour: "numeric",
                      hour12: true,
                    })}
                  </span>
                ))}
              </div>
              {days.map((day) => {
                const key = dayKey(day);
                const isToday = key === today;
                const isSelected = selectedDate === key;
                const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                const blocks = blocksByDay.get(key) ?? [];

                return (
                  <div
                    key={key}
                    style={{ height: gridHeight }}
                    className={`border-border/60 relative border-l ${
                      isToday
                        ? "bg-primary/[0.03]"
                        : isSelected
                          ? "bg-muted/35"
                          : isWeekend
                            ? "bg-muted/20"
                            : ""
                    }`}
                  >
                    {hours.map((hour) => (
                      <div key={hour}>
                        <div
                          style={{ top: (hour - startHour) * HOUR_PX }}
                          className="border-border/70 absolute right-0 left-0 border-t"
                        />
                        {hour < endHour && (
                          <div
                            style={{ top: (hour - startHour + 0.5) * HOUR_PX }}
                            className="border-border/35 absolute right-0 left-0 border-t border-dashed"
                          />
                        )}
                      </div>
                    ))}

                    {isToday && showNowLine && (
                      <div
                        aria-hidden="true"
                        style={{ top: nowTop }}
                        className="pointer-events-none absolute right-0 left-0 z-10 flex items-center"
                      >
                        <span className="bg-primary -ml-1 size-2 rounded-full" />
                        <span className="bg-primary h-[1.5px] flex-1" />
                      </div>
                    )}

                    {blocks.map((block) => {
                      const tokens = classColorTokens(block.meeting.className);
                      const timeLabel = new Date(
                        block.meeting.scheduledAt,
                      ).toLocaleTimeString("en-GB", {
                        hour: "numeric",
                        minute: "2-digit",
                        hour12: true,
                      });
                      const titleAttr = `${block.meeting.topic} · ${block.meeting.className} · ${timeLabel}`;
                      const blockStyle = {
                        top: block.top,
                        height: Math.max(block.height, 26),
                        left: `calc(${(block.lane / block.lanes) * 100}% + 2px)`,
                        width: `calc(${100 / block.lanes}% - 4px)`,
                      };
                      const blockClass = `focus-visible:ring-ring absolute flex gap-1.5 overflow-hidden rounded-md border px-1.5 py-1 text-left shadow-2xs transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none ${tokens.card}`;
                      const content = (
                        <>
                          <span
                            aria-hidden="true"
                            className={`w-[3px] shrink-0 self-stretch rounded-full ${tokens.accent}`}
                          />
                          <div className="min-w-0 flex-1">
                            <p
                              className={`truncate text-[11px] leading-4 font-semibold ${tokens.title}`}
                            >
                              {block.meeting.topic}
                            </p>
                            <p
                              className={`truncate text-[10px] leading-3.5 tabular-nums ${tokens.meta}`}
                            >
                              {timeLabel} · {block.meeting.className}
                            </p>
                          </div>
                        </>
                      );

                      return block.meeting.classCode ? (
                        <Link
                          key={block.meeting.id}
                          href={`/dashboard/class/${block.meeting.classCode}`}
                          title={titleAttr}
                          style={blockStyle}
                          className={blockClass}
                        >
                          {content}
                        </Link>
                      ) : (
                        <div
                          key={block.meeting.id}
                          title={titleAttr}
                          style={blockStyle}
                          className={blockClass}
                        >
                          {content}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-16 text-center">
              <span className="bg-muted text-muted-foreground flex size-10 items-center justify-center rounded-full">
                <HugeiconsIcon
                  icon={Calendar03Icon}
                  size={18}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </span>
              <p className="text-sm font-medium text-foreground">
                Nothing scheduled this week.
              </p>
              <p className="text-muted-foreground max-w-xs text-xs">
                Meetings added to classes will appear here.
              </p>
              {weekOffset !== 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setWeekOffset(0);
                    onSelectDate?.(today);
                  }}
                  className="border-border bg-background hover:bg-muted focus-visible:ring-ring mt-1 rounded-md border px-3 py-1.5 text-xs font-medium text-foreground transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none"
                >
                  Back to this week
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
