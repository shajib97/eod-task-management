import type { ShiftTask } from "../lib/workspace-api";

type FollowUp = Partial<Pick<ShiftTask, "ownerEmail" | "dueAtDhaka" | "isOverdue" | "blockerReason" | "blockerTicket" | "scheduledAtDhaka">>;

export default function TaskFollowUpSummary({ task }: { task: FollowUp }) {
    const { ownerEmail, dueAtDhaka, isOverdue, blockerReason, blockerTicket } = task;
    if (!ownerEmail && !dueAtDhaka && !blockerReason && !blockerTicket) return null;

    return (
        <div className="mt-1 space-y-1 text-xs text-slate-600 [overflow-wrap:anywhere]">
            {task.scheduledAtDhaka && <p>Check opens {task.scheduledAtDhaka.replace("T", " ")} Dhaka</p>}
            {ownerEmail && <p><span className="font-medium">Owner:</span> {ownerEmail}</p>}
            {dueAtDhaka && (
                <p className={isOverdue ? "font-semibold text-red-700" : undefined}>
                    {isOverdue ? "Overdue:" : "Due:"}{" "}<time dateTime={`${dueAtDhaka}+06:00`}>{dueAtDhaka.replace("T", " ")} Dhaka</time>
                </p>
            )}
            {blockerReason && <p className="whitespace-pre-wrap"><span className="font-medium">Blocker:</span> {blockerReason}</p>}
            {blockerTicket && <p><span className="font-medium">Ticket:</span> {blockerTicket}</p>}
        </div>
    );
}
