import type { TemplateSchedule } from "./workspace-api";

export const scheduleDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const scheduleLabels = { daily: "Daily", weekdays: "Selected weekdays", "month-end": "Month-end", holidays: "Holidays only" };

export function templateScheduleLabel(schedule: TemplateSchedule) {
    const mode = schedule.scheduleMode ?? "daily";
    const selectedDays = scheduleDays.filter((_, index) => (schedule.weekdaysMask & (1 << index)) !== 0);
    const label = mode === "weekdays" ? selectedDays.join(", ") : scheduleLabels[mode];
    const timing = schedule.recurrenceMinutes ? `every ${schedule.recurrenceMinutes} min` : schedule.deadlineTime ? `due ${schedule.deadlineTime} Dhaka` : "";
    const holidayDay = mode === "holidays" && selectedDays.length ? selectedDays.join(", ") : "";
    const monthWeek = mode === "holidays" && schedule.holidayWeekOfMonth ? `week ${schedule.holidayWeekOfMonth}` : "";
    const firstDue = schedule.firstDueOffsetMinutes ? `first due after ${schedule.firstDueOffsetMinutes} min` : "";
    return [label, holidayDay, monthWeek, schedule.skipHolidays ? "skip holidays" : "", timing, firstDue].filter(Boolean).join(" · ");
}
