"use client";

import { useId, useMemo, useState } from "react";
import dayjs, { type Dayjs } from "dayjs";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { formatThaiShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

/** Every cell of the month grid, padded to whole weeks. */
function buildGrid(month: Dayjs): Dayjs[] {
  const start = month.startOf("month").startOf("week");
  const end = month.endOf("month").endOf("week");
  const days: Dayjs[] = [];

  for (let day = start; day.isBefore(end); day = day.add(1, "day")) {
    days.push(day);
  }

  return days;
}

interface DatePickerProps {
  /** ISO, or empty for none */
  value?: string;
  onChange: (next: string | undefined) => void;
  /**
   * Which end of the picked day is reported: a start date covers the day from
   * 00:00, an end date up to 23:59:59.999, so both bounds stay inclusive.
   */
  edge: "start" | "end";
  /** ISO — earlier days can't be picked (an end date's start) */
  min?: string;
  /** ISO — later days can't be picked (a start date's end) */
  max?: string;
  /** the trigger's id, for a <label htmlFor> */
  id?: string;
  placeholder?: string;
  /** names the clear button, e.g. "ล้างวันที่เริ่ม" */
  clearLabel?: string;
  triggerClassName?: string;
}

/**
 * One-day calendar with Buddhist years, written against dayjs rather than
 * pulling in a calendar dependency. Picking a day closes it. Date filters use
 * two of these — วันที่เริ่ม / วันที่สิ้นสุด — bounding each other through
 * min / max (user's call, 2026-12-01).
 */
export function DatePicker({
  value,
  onChange,
  edge,
  min,
  max,
  id,
  placeholder = "เลือกวันที่",
  clearLabel = "ล้างวันที่",
  triggerClassName,
}: DatePickerProps) {
  const ownId = useId();
  const triggerId = id ?? ownId;
  const [open, setOpen] = useState(false);

  const picked = value ? dayjs(value) : undefined;
  const minDay = min ? dayjs(min) : undefined;
  const maxDay = max ? dayjs(max) : undefined;
  const [month, setMonth] = useState(() => picked ?? minDay ?? dayjs());
  const days = useMemo(() => buildGrid(month), [month]);

  const select = (day: Dayjs) => {
    onChange((edge === "start" ? day.startOf("day") : day.endOf("day")).toISOString());
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen} triggerId={triggerId}>
      <PopoverTrigger
        id={triggerId}
        className={cn(
          "flex items-center justify-between rounded-lg border bg-[#f8fafc] p-2.5 text-sm",
          picked ? "text-foreground" : "text-slate-400",
          triggerClassName,
        )}
      >
        <span className="truncate">
          {picked ? formatThaiShortDate(picked.toISOString()) : placeholder}
        </span>
        <span className="flex items-center gap-1">
          {picked && (
            <X
              className="size-3.5 text-muted-foreground hover:text-foreground"
              role="button"
              aria-label={clearLabel}
              onClick={(event) => {
                event.stopPropagation();
                onChange(undefined);
              }}
            />
          )}
          <CalendarDays className="size-3.5" aria-hidden />
        </span>
      </PopoverTrigger>

      <PopoverContent align="start" className="w-[280px] p-3">
        <div className="flex items-center justify-between pb-2">
          <button
            type="button"
            aria-label="เดือนก่อนหน้า"
            onClick={() => setMonth((m) => m.subtract(1, "month"))}
            className="rounded-md p-1 text-muted-foreground hover:bg-secondary"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <span className="text-sm font-semibold text-brand-navy-mid">
            {month.format("MMMM BBBB")}
          </span>
          <button
            type="button"
            aria-label="เดือนถัดไป"
            onClick={() => setMonth((m) => m.add(1, "month"))}
            className="rounded-md p-1 text-muted-foreground hover:bg-secondary"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-y-1 text-center">
          {WEEKDAYS.map((weekday) => (
            <span key={weekday} className="text-[11px] text-slate-400">
              {weekday}
            </span>
          ))}

          {days.map((day) => {
            const outside = !day.isSame(month, "month");
            const isPicked = picked && day.isSame(picked, "day");
            const disabled =
              (minDay && day.isBefore(minDay, "day")) ||
              (maxDay && day.isAfter(maxDay, "day"));

            return (
              <button
                key={day.toISOString()}
                type="button"
                disabled={disabled}
                onClick={() => select(day)}
                className={cn(
                  "mx-auto flex size-8 items-center justify-center rounded-md text-xs",
                  outside && "text-slate-300",
                  isPicked && "bg-brand-navy-mid font-semibold text-white",
                  !isPicked && !disabled && "hover:bg-secondary",
                  disabled && "cursor-not-allowed text-slate-200",
                )}
              >
                {day.format("D")}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
