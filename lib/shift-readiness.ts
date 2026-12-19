import type { ShiftTask } from "./workspace-api";

const isUnfinished = (task: ShiftTask) => task.status !== "Completed";

export const taskReviewFilters = {
    unfinished: { label: "Unfinished", matches: isUnfinished },
    blocked: { label: "Blocked", matches: (task: ShiftTask) => task.status === "Blocked" },
    overdue: { label: "Overdue", matches: (task: ShiftTask) => isUnfinished(task) && Boolean(task.isOverdue) },
    carryovers: { label: "Open carry-overs", matches: (task: ShiftTask) => isUnfinished(task) && Boolean(task.carriedOver) },
    unacknowledged: { label: "Awaiting acknowledgment", matches: (task: ShiftTask) => Boolean(task.handoverId) && !task.acknowledgedAtDhaka },
    unassigned: { label: "Missing owner", matches: (task: ShiftTask) => isUnfinished(task) && !task.isUpcoming && !task.ownerId },
    "missing-notes": { label: "Missing handover notes", matches: (task: ShiftTask) => isUnfinished(task) && !task.scheduledAtDhaka && !task.notes?.trim() },
};

export type TaskReview = keyof typeof taskReviewFilters;

export function parseTaskReview(value: unknown): TaskReview | undefined {
    if (typeof value === "string" && Object.hasOwn(taskReviewFilters, value)) return value as TaskReview;
}
