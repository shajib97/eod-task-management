"use client";

import { useState } from "react";
import type { TemplateSchedule } from "../lib/workspace-api";
import { scheduleDays, scheduleLabels } from "../lib/template-schedule";

const inputClass = "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm";

export default function TemplateScheduleFields({ schedule }: { schedule?: TemplateSchedule }) {
    const [mode, setMode] = useState<TemplateSchedule["scheduleMode"]>(schedule?.scheduleMode ?? "daily");
    const [weekdaysMask, setWeekdaysMask] = useState(schedule?.weekdaysMask ?? 0);
    const [timing, setTiming] = useState(schedule?.recurrenceMinutes ? "recurring" : schedule?.deadlineTime ? "deadline" : "none");

    return (
        <div className="space-y-2">
            <label className="block text-sm font-medium">
                Repeat
                <select name="scheduleMode" value={mode} onChange={event => setMode(event.target.value as TemplateSchedule["scheduleMode"])} className={inputClass}>
                    {Object.entries(scheduleLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
            </label>
            {(mode === "weekdays" || mode === "holidays") && (
                <fieldset className="space-y-1">
                    <legend className="text-xs font-medium">{mode === "holidays" ? "Holiday weekdays (leave all blank for any holiday)" : "Choose at least one weekday"}</legend>
                    <input type="hidden" name="weekdaysMask" value={weekdaysMask} />
                    <div className="flex flex-wrap gap-2">
                        {scheduleDays.map((day, index) => (
                            <label key={day} className="inline-flex min-h-8 items-center gap-1 text-xs">
                                <input
                                    type="checkbox"
                                    checked={Boolean(weekdaysMask & (1 << index))}
                                    required={mode === "weekdays" && index === 0 && weekdaysMask === 0}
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
                <label className="block text-xs font-medium">
                    Week of month
                    <select name="holidayWeekOfMonth" defaultValue={schedule?.holidayWeekOfMonth ?? 0} className={inputClass}>
                        <option value="0">Every matching holiday</option>
                        <option value="1">First week</option>
                        <option value="2">Second week</option>
                        <option value="3">Third week</option>
                        <option value="4">Fourth week</option>
                        <option value="5">Fifth week</option>
                    </select>
                    <span className="mt-1 block font-normal text-slate-600">Fridays, Saturdays and saved holiday dates qualify.</span>
                </label>
            ) : (
                <label className="inline-flex min-h-8 items-center gap-2 text-xs">
                    <input type="checkbox" name="skipHolidays" defaultChecked={schedule ? Boolean(schedule.skipHolidays) : true} className="checkbox checkbox-sm" />
                    Skip Fridays, Saturdays and configured holidays
                </label>
            )}
            <label className="block text-sm font-medium">
                Timing within shift
                <select value={timing} onChange={event => setTiming(event.target.value)} className={inputClass}>
                    <option value="none">No timed deadline</option>
                    <option value="deadline">Specific deadline</option>
                    <option value="recurring">Recurring checks</option>
                </select>
            </label>
            {timing === "deadline" && (
                <label className="block text-sm font-medium">
                    Deadline (Dhaka)
                    <input name="deadlineTime" type="time" required defaultValue={schedule?.deadlineTime ?? ""} className={inputClass} />
                </label>
            )}
            {timing === "recurring" && (
                <>
                <label className="block text-sm font-medium">
                    Check interval
                    <select name="recurrenceMinutes" defaultValue={schedule?.recurrenceMinutes ?? 15} className={inputClass}>
                        <option value="15">Every 15 minutes</option>
                        <option value="30">Every 30 minutes</option>
                        <option value="60">Every hour</option>
                        <option value="120">Every 2 hours</option>
                    </select>
                    <span className="mt-1 block text-xs font-normal text-slate-600">Each interval has its own check and deadline, starting with the shift.</span>
                </label>
                <label className="block text-xs font-medium">
                    First deadline (minutes after shift starts, optional)
                    <input name="firstDueOffsetMinutes" type="number" min={1} max={120} defaultValue={schedule?.firstDueOffsetMinutes ?? ""} className={inputClass} />
                    <span className="mt-1 block font-normal text-slate-600">Leave blank for a full first interval.</span>
                </label>
                </>
            )}
        </div>
    );
}
