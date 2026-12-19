import { cache } from "react";
import type { TaskHistoryItem } from "../components/TaskHistoryTable";
import { requestBackend } from "./backend";

export type ShiftKey = {
    date: string;
    name: "morning" | "evening" | "night";
};

export type TaskStatus = "Pending" | "In progress" | "Completed" | "Blocked";
export type TaskAssignee = { id: string; email: string };

export type ShiftTask = {
    id: number;
    name: string;
    notes: string | null;
    status: TaskStatus;
    carriedOver: number;
    handoverId: number | null;
    acknowledgedAtDhaka: string | null;
    acknowledgedByEmail: string | null;
    startedAtDhaka: string | null;
    completedAtDhaka: string | null;
    ownerId: string | null;
    ownerEmail: string | null;
    dueAtDhaka: string | null;
    isOverdue: number;
    blockerReason: string | null;
    blockerTicket: string | null;
    followUpRevision: number;
    scheduledAtDhaka: string | null;
    isUpcoming: number;
};

export type ShiftReportTask = {
    id: number;
    name: string;
    notes: string | null;
    reportStatus: TaskStatus | "Handed over" | "Missed";
    carriedIn: number;
    startedAtDhaka?: string | null;
    completedAtDhaka: string | null;
    nextShiftDate: string | null;
    nextShiftName: ShiftKey["name"] | null;
    ownerEmail?: string | null;
    dueAtDhaka?: string | null;
    blockerReason?: string | null;
    blockerTicket?: string | null;
};

export type ReportFormat = "pdf" | "xlsx";

export type ReportException = {
    id: number;
    name: string;
    status: ShiftReportTask["reportStatus"];
    reasons: string[];
    overdue: boolean;
    ownerEmail: string | null;
    dueAtDhaka: string | null;
    blockerReason: string | null;
    blockerTicket: string | null;
};

export type ReportSnapshot = {
    shift: ShiftKey;
    subject: string;
    tasks: ShiftReportTask[] | null;
    legacyText: string | null;
    revision: string;
    exceptions?: ReportException[];
};

type ReportDeliveryStatus = "Pending" | "Sending" | "Sent" | "Failed" | "Uncertain";

export const reportDeliveryLabels: Record<ReportDeliveryStatus, string> = {
    Pending: "Queued",
    Sending: "Awaiting confirmation",
    Sent: "Sent",
    Failed: "Needs review",
    Uncertain: "Needs review",
};

type ReportDelivery = {
    deliveryStatus: ReportDeliveryStatus;
    requestedByEmail: string | null;
    requestedAtDhaka: string | null;
    sentAtDhaka: string | null;
    verifiedAtDhaka: string | null;
    attempts: number;
    lastError: string | null;
    recipientEmails: string;
    reportSubject: string;
    reportBody: string;
    attachmentFormat: ReportFormat | null;
};

export type TemplateSchedule = {
    scheduleMode: "daily" | "weekdays" | "month-end" | "holidays";
    weekdaysMask: number;
    skipHolidays: number;
    deadlineTime?: string | null;
    recurrenceMinutes?: number | null;
    holidayWeekOfMonth?: number;
    firstDueOffsetMinutes?: number | null;
};

export type TaskTemplate = TemplateSchedule & {
    id: number;
    name: string;
    shift_name: ShiftKey["name"];
    is_active: number;
    displayOrder: number;
};

type ApprovedUser = {
    email: string;
    role: "admin" | "operator";
    is_active: number;
    accountReady: number;
};

export type Handover = {
    id: number;
    task_id: number;
    task_name: string;
    from_date: string;
    from_shift_name: string;
    to_date: string;
    to_shift_name: string;
    acknowledgedAtDhaka: string | null;
    acknowledgedByEmail: string | null;
};

type RecentActivity = Pick<TaskHistoryItem,
    "id" | "taskId" | "taskName" | "newStatus" | "changedByEmail" | "changedAtDhaka">;

function shiftQuery(date: string, shift: ShiftKey["name"]) {
    return new URLSearchParams({ date, shift });
}

export const getCurrentShiftKey = cache(() => requestBackend<ShiftKey>("/shifts/current"));

export function getShiftTasks(date: string, name: ShiftKey["name"]) {
    return requestBackend<ShiftTask[]>(`/tasks?${shiftQuery(date, name)}`);
}

export function getTaskAssignees() {
    return requestBackend<TaskAssignee[]>("/tasks/assignees");
}

export function getShiftReport(shift: ShiftKey) {
    return requestBackend<ShiftReportTask[]>(`/reports?${shiftQuery(shift.date, shift.name)}`);
}

export function getReportDeliveryStatus(shift: ShiftKey) {
    return requestBackend<ReportDelivery | null>(`/reports/delivery?${shiftQuery(shift.date, shift.name)}`);
}

export function getPreviousShiftReportStatus(shift: ShiftKey) {
    return requestBackend<{ shift: ShiftKey; deliveryStatus: ReportDeliveryStatus | null }>(
        `/reports/previous-delivery?${shiftQuery(shift.date, shift.name)}`,
    );
}

export function getReportSnapshot(shift: ShiftKey) {
    return requestBackend<ReportSnapshot>(`/reports/snapshot?${shiftQuery(shift.date, shift.name)}`);
}

export function getTaskTemplates() {
    return requestBackend<TaskTemplate[]>("/templates");
}

export function getChecklistHolidays() {
    return requestBackend<{ date: string; name: string }[]>("/templates/holidays");
}

export function getEmailReportSettings() {
    return requestBackend<{ enabled: boolean; recipientEmails: string }>("/settings/email");
}

export function getApprovedUsers() {
    return requestBackend<ApprovedUser[]>("/users");
}

export function getHandovers() {
    return requestBackend<Handover[]>("/handovers");
}

export function getTaskHistory() {
    return requestBackend<TaskHistoryItem[]>("/task-history");
}

export function getRecentTaskActivity() {
    return requestBackend<RecentActivity[]>("/recent-activity");
}

export type AuditEvent = {
    id: string;
    occurredAt: string;
    requestId: string;
    action: string;
    outcome: "success" | "denied" | "failure" | "started" | "uncertain";
    actorType: "user" | "system" | "anonymous";
    actorId: string | null;
    actorEmail: string | null;
    actorRole: "admin" | "operator" | null;
    actorService: string | null;
    targetType: string;
    targetId: string | null;
    details: Record<string, string | number | boolean | null>;
};

export function getAuditEvents(filters: URLSearchParams) {
    return requestBackend<{ items: AuditEvent[]; nextBefore: string | null }>(`/audit-events?${filters}`);
}
