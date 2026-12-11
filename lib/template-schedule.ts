import type { TemplateSchedule } from "./workspace-api";

export const scheduleDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const scheduleLabels = { daily: "Daily", weekdays: "Selected weekdays", "month-end": "Month-end", holidays: "Holidays only" };

export function templateScheduleLabel(schedule: TemplateSchedule) {
    const mode = schedule.scheduleMode ?? "daily";
    const selectedDays = scheduleDays.filter((_, index) => (schedule.weekdaysMask & (1 << index)) !== 0);
    const label = mode === "weekdays" ? selectedDays.join(", ") : scheduleLabels[mode];
    return schedule.skipHolidays ? `${label} · skip holidays` : label;
}
