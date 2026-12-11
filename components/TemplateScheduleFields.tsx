"use client";

import { useState } from "react";
import type { TemplateSchedule } from "../lib/workspace-api";
import { scheduleDays, scheduleLabels } from "../lib/template-schedule";

const inputClass = "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm";

export default function TemplateScheduleFields({ schedule }: { schedule?: TemplateSchedule }) {
    const [mode, setMode] = useState<TemplateSchedule["scheduleMode"]>(schedule?.scheduleMode ?? "daily");
    const [weekdaysMask, setWeekdaysMask] = useState(schedule?.weekdaysMask ?? 0);

    return (
        <div className="space-y-2">
            <label className="block text-sm font-medium">
                Repeat
                <select name="scheduleMode" value={mode} onChange={event => setMode(event.target.value as TemplateSchedule["scheduleMode"])} className={inputClass}>
                    {Object.entries(scheduleLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
            </label>
            {mode === "weekdays" && (
                <fieldset className="space-y-1">
                    <legend className="text-xs font-medium">Choose at least one weekday</legend>
                    <input type="hidden" name="weekdaysMask" value={weekdaysMask} />
                    <div className="flex flex-wrap gap-2">
                        {scheduleDays.map((day, index) => (
                            <label key={day} className="inline-flex min-h-8 items-center gap-1 text-xs">
                                <input
                                    type="checkbox"
                                    checked={Boolean(weekdaysMask & (1 << index))}
                                    required={index === 0 && weekdaysMask === 0}
                                    onChange={() => setWeekdaysMask(previous => previous ^ (1 << index))}
                                    className="checkbox checkbox-xs"
                                />
                                {day}
                            </label>
                        ))}
                    </div>
                </fieldset>
            )}
            {mode === "month-end" && <p className="text-xs text-slate-600">Last calendar day of the month.</p>}
            {mode === "holidays" ? (
                <p className="text-xs text-slate-600">Uses the dates in the holiday calendar.</p>
            ) : (
                <label className="inline-flex min-h-8 items-center gap-2 text-xs">
                    <input type="checkbox" name="skipHolidays" defaultChecked={Boolean(schedule?.skipHolidays)} className="checkbox checkbox-sm" />
                    Skip configured holidays
                </label>
            )}
        </div>
    );
}
