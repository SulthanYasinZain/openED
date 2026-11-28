"use client";

import { useState } from "react";
import ScheduleCalendar, { type ScheduleMeeting } from "./schedule-calendar";
import ScheduleGantt, { dayKey, mondayOfWeek } from "./schedule-gantt";

const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;

function weekOffsetForDate(key: string): number {
  const target = new Date(`${key}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 0;

  const todayMonday = mondayOfWeek(new Date());
  const targetMonday = mondayOfWeek(target);

  const todayUtc = Date.UTC(
    todayMonday.getFullYear(),
    todayMonday.getMonth(),
    todayMonday.getDate(),
  );
  const targetUtc = Date.UTC(
    targetMonday.getFullYear(),
    targetMonday.getMonth(),
    targetMonday.getDate(),
  );

  return Math.round((targetUtc - todayUtc) / MS_PER_WEEK);
}

function shiftDateByWeeks(key: string, deltaWeeks: number): string {
  const parsed = new Date(`${key}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dayKey(new Date());
  parsed.setDate(parsed.getDate() + deltaWeeks * 7);
  return dayKey(parsed);
}

export default function ScheduleSection({
  meetings,
}: {
  meetings: ScheduleMeeting[];
}) {
  const [selectedDate, setSelectedDate] = useState(() => dayKey(new Date()));
  const [weekOffset, setWeekOffset] = useState(0);

  function handleSelectDate(key: string) {
    setSelectedDate(key);
    setWeekOffset(weekOffsetForDate(key));
  }

  function handleWeekOffsetChange(nextOffset: number) {
    const delta = nextOffset - weekOffset;
    setWeekOffset(nextOffset);
    if (delta !== 0) {
      setSelectedDate((current) => shiftDateByWeeks(current, delta));
    }
  }

  return (
    <div className="mt-6 grid grid-cols-1 overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_2px_0_oklch(0_0_0/0.03)] lg:h-[30rem] lg:grid-cols-[minmax(0,1fr)_18.5rem] lg:divide-x lg:divide-border">
      <ScheduleGantt
        meetings={meetings}
        selectedDate={selectedDate}
        onSelectDate={handleSelectDate}
        weekOffset={weekOffset}
        onWeekOffsetChange={handleWeekOffsetChange}
      />
      <ScheduleCalendar
        meetings={meetings}
        selectedDate={selectedDate}
        onSelectDate={handleSelectDate}
      />
    </div>
  );
}
