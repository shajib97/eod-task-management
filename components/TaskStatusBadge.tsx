import type { TaskStatus } from "../lib/workspace-api";

const colors = {
    Pending: "badge-warning",
    "In progress": "badge-info",
    Completed: "badge-success",
    Blocked: "bg-red-100 text-red-800 border-red-200",
    "Handed over": "badge-info",
    Missed: "bg-red-100 text-red-800 border-red-200",
};

export default function TaskStatusBadge({ status }: { status: TaskStatus | "Handed over" | "Missed" }) {
    return <span className={`badge whitespace-nowrap ${colors[status]}`}>{status}</span>;
}
