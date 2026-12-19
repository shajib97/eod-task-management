import type { ShiftTask } from "../lib/workspace-api";
import { acknowledgeHandover } from "../app/(workspace)/handovers/actions";
import TaskActionForm from "./TaskActionForm";
import SubmitButton from "./SubmitButton";

export default function HandoverAcknowledgment({ task }: { task: ShiftTask }) {
    if (!task.handoverId) return null;

    if (task.acknowledgedAtDhaka) {
        return (
            <div className="mt-2 rounded-lg bg-emerald-50 p-2 text-sm text-emerald-800">
                <p className="font-semibold">Handover acknowledged</p>
                <p className="text-xs [overflow-wrap:anywhere]">{task.acknowledgedByEmail} · {task.acknowledgedAtDhaka} · Dhaka</p>
            </div>
        );
    }

    return (
        <div className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5">
            <p className="text-sm font-semibold text-amber-900">Awaiting acknowledgment</p>
            <TaskActionForm action={acknowledgeHandover} className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <input type="hidden" name="id" value={task.id} />
                <input type="hidden" name="handoverId" value={task.handoverId} />
                <input type="hidden" name="revision" value={task.followUpRevision} />
                {task.status !== "Completed" && (
                    <label className="flex items-center gap-2 text-sm text-slate-700">
                        <input name="takeOwnership" type="checkbox" className="checkbox checkbox-sm" />
                        {task.ownerId ? "Replace current owner with me" : "Take ownership"}
                    </label>
                )}
                <SubmitButton
                    label="Acknowledge"
                    pendingLabel="Acknowledging…"
                    ariaLabel={`Acknowledge handover: ${task.name}`}
                    className="btn-sm rounded-lg border-amber-400"
                />
            </TaskActionForm>
        </div>
    );
}
