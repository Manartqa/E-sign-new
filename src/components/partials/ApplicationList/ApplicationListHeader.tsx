"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import {
  DatePicker,
  FILTER_TRIGGER,
  LabeledSelect,
} from "@/components/common";
import { STATUS_OPTIONS } from "@/constant/status";
import { cn } from "@/lib/utils";
import { useApplicationTypes } from "@/hooks/master";
import type { ApplicationListParams } from "@/types/app/applications";
import {
  MY_DECISION_OPTIONS,
  URGENT_OPTIONS,
  withMyDecision,
} from "./ApplicationList.config";

interface ApplicationListHeaderProps {
  filters: ApplicationListParams;
  onApply: (next: ApplicationListParams) => void;
  onReset: () => void;
  /** the pending route pins the status, so its dropdown is hidden */
  lockStatus?: boolean;
}

/**
 * Figma: app-list › filter card (6:330).
 *
 * The design's date range (`ช่วงวันที่`), now two pickers วันที่เริ่ม /
 * วันที่สิ้นสุด, filters on วันที่รับเรื่อง. The
 * handoff API table has no date-range parameter, so `dateFrom`/`dateTo` are
 * this app's own names — confirm them when the real endpoint lands.
 */
export function ApplicationListHeader({
  filters,
  onApply,
  onReset,
  lockStatus = false,
}: ApplicationListHeaderProps) {
  const [draft, setDraft] = useState(filters);

  // Reset the unsubmitted draft whenever the applied filters change from the
  // outside (stat-card click, ล้างค่า). Done during render, not in an effect,
  // so the inputs never paint one frame of stale values.
  const [appliedFilters, setAppliedFilters] = useState(filters);
  if (appliedFilters !== filters) {
    setAppliedFilters(filters);
    setDraft(filters);
  }

  const { options: applicationTypes } = useApplicationTypes();
  const typeOptions = useMemo(
    () => [{ value: "all", label: "ทุกประเภท" }, ...applicationTypes],
    [applicationTypes],
  );
  const statusOptions = useMemo(
    () => [{ value: "all", label: "ทั้งหมด" }, ...STATUS_OPTIONS],
    [],
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onApply({ ...draft, page: 1 });
      }}
      // two rows of four columns: the selects on top, the dates and buttons
      // below. The pending page has no สถานะ / ผลการพิจารณาของฉัน, so its
      // search box takes their column.
      className="grid grid-cols-1 gap-4 rounded-2xl border bg-card p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-4"
    >
      <div className={cn("flex min-w-0 flex-col gap-1.5", lockStatus && "lg:col-span-2")}>
        <label htmlFor="keyword" className="text-sm font-medium text-[#334155]">
          ค้นหา
        </label>
        <div className="flex items-center gap-2.5 rounded-lg border bg-white p-2.5">
          <Search
            className="size-4 shrink-0 text-muted-foreground"
            aria-hidden
          />
          <input
            id="keyword"
            value={draft.keyword ?? ""}
            onChange={(e) =>
              setDraft((d) => ({ ...d, keyword: e.target.value }))
            }
            placeholder="ค้นหาผู้ประกอบการ, เลขที่คำขอ, ผู้ซื้อ/ปลายทาง..."
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
          />
        </div>
      </div>

      <LabeledSelect
        label="ประเภท"
        className="min-w-0"
        labelClassName="text-[#334155]"
        triggerClassName={FILTER_TRIGGER}
        value={draft.type ?? "all"}
        options={typeOptions}
        onChange={(value) => setDraft((d) => ({ ...d, type: value }))}
      />

      {!lockStatus && (
        <LabeledSelect
          label="สถานะ"
          className="min-w-0"
          labelClassName="text-[#334155]"
          triggerClassName={FILTER_TRIGGER}
          value={draft.status ?? "all"}
          options={statusOptions}
          onChange={(value) =>
            setDraft((d) => ({
              ...d,
              status: value as ApplicationListParams["status"],
            }))
          }
        />
      )}

      {/* shown on both routes: the pending page hides สถานะ, not this */}
      <LabeledSelect
        label="ความเร่งด่วน"
        className="min-w-0"
        labelClassName="text-[#334155]"
        triggerClassName={FILTER_TRIGGER}
        value={draft.urgent ?? "all"}
        options={[...URGENT_OPTIONS]}
        onChange={(value) =>
          setDraft((d) => ({
            ...d,
            urgent: value as ApplicationListParams["urgent"],
          }))
        }
      />

      {/* คำขอทั้งหมด only: the pending route is the officer's turn, so
          nothing on it has their decision yet */}
      {!lockStatus && (
        <LabeledSelect
          label="ผลการพิจารณาของฉัน"
          className="min-w-0"
          labelClassName="text-[#334155]"
          triggerClassName={FILTER_TRIGGER}
          value={draft.myDecision ?? "all"}
          options={[...MY_DECISION_OPTIONS]}
          onChange={(value) =>
            setDraft((d) =>
              withMyDecision(
                d,
                value as NonNullable<ApplicationListParams["myDecision"]>,
              ),
            )
          }
        />
      )}

      {/* วันที่รับเรื่อง, both ends inclusive; each picker keeps the other's
          bound, so the start can never pass the end */}
      <div className="flex min-w-0 flex-col gap-1.5">
        <label htmlFor="dateFrom" className="text-sm font-medium text-[#334155]">
          วันที่เริ่ม
        </label>
        <DatePicker
          id="dateFrom"
          edge="start"
          value={draft.dateFrom}
          max={draft.dateTo}
          onChange={(dateFrom) => setDraft((d) => ({ ...d, dateFrom: dateFrom ?? "" }))}
          placeholder="เลือกวันที่เริ่ม"
          clearLabel="ล้างวันที่เริ่ม"
          triggerClassName="h-[42px]"
        />
      </div>

      <div className="flex min-w-0 flex-col gap-1.5">
        <label htmlFor="dateTo" className="text-sm font-medium text-[#334155]">
          วันที่สิ้นสุด
        </label>
        <DatePicker
          id="dateTo"
          edge="end"
          value={draft.dateTo}
          min={draft.dateFrom}
          onChange={(dateTo) => setDraft((d) => ({ ...d, dateTo: dateTo ?? "" }))}
          placeholder="เลือกวันที่สิ้นสุด"
          clearLabel="ล้างวันที่สิ้นสุด"
          triggerClassName="h-[42px]"
        />
      </div>

      {/* right after วันที่สิ้นสุด, not pushed to the last column (user's call, 2026-12-01) */}
      <div className="flex items-end gap-2">
        <button
          type="submit"
          className="rounded-lg bg-brand-navy-mid px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-navy-hover"
        >
          ค้นหา
        </button>
        <button
          type="button"
          onClick={onReset}
          className="rounded-lg px-4 py-2.5 text-sm font-semibold text-brand-navy-mid hover:bg-secondary"
        >
          รีเซ็ต
        </button>
      </div>
    </form>
  );
}
