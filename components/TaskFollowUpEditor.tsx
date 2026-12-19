"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { updateTaskFollowUp } from "../app/(workspace)/shift-tasks/actions";
import type { ShiftTask, TaskAssignee } from "../lib/workspace-api";
import TaskFollowUpSummary from "./TaskFollowUpSummary";

const fieldClass = "mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm";

export default function TaskFollowUpEditor({ task, assignees }: { task: ShiftTask; assignees: TaskAssignee[] }) {
    const router = useRouter();
    const [revision, setRevision] = useState<number | null>(null);
    const [blocked, setBlocked] = useState(false);
    const [pending, setPending] = useState(false);
    const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);
    const completed = task.status === "Completed";

    function startEditing() {
        setRevision(task.followUpRevision);
        setBlocked(task.status === "Blocked");
        setResult(null);
    }

    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (pending) return;

        const data = new FormData(event.currentTarget);
        setPending(true);
        setResult(null);
        try {
            const response = await updateTaskFollowUp(data);
            if (response.success) {
                toast.success(response.message);
                setRevision(null);
            } else {
                setResult(response);
            }
            router.refresh();
        } catch {
            setResult({ success: false, message: "Could not save the task details. Your draft is still here." });
        } finally {
            setPending(false);
        }
    }

    return (
        <section className="mt-3 border-b border-slate-100 pb-3" aria-label="Task follow-up">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Ownership and blockers</h3>
                {revision === null && (
                    <button type="button" onClick={startEditing} className="rounded px-2 py-1 text-sm font-semibold underline decoration-amber-400 underline-offset-4">
                        Edit follow-up
                    </button>
                )}
            </div>
            {revision === null ? <TaskFollowUpSummary task={task} /> : (
                <form onSubmit={save} className="mt-2">
                    <input type="hidden" name="id" value={task.id} />
                    <input type="hidden" name="revision" value={revision} />
                    <fieldset disabled={pending} className="space-y-2">
                        <div className="grid gap-2">
                            <label className="block text-xs font-semibold">
                                Owner
                                <select name="ownerId" defaultValue={task.ownerId ?? ""} className={fieldClass}>
                                    <option value="">Unassigned</option>
                                    {task.ownerId && !assignees.some(person => person.id === task.ownerId) && (
                                        <option value={task.ownerId}>{task.ownerEmail ?? "Previous owner"} (inactive)</option>
                                    )}
                                    {assignees.map(person => <option key={person.id} value={person.id}>{person.email}</option>)}
                                </select>
                            </label>
                            <label className="block text-xs font-semibold">
                                Due time (Dhaka)
                                <input
                                    type="datetime-local"
                                    name="dueAtDhaka"
                                    min="1000-01-02T00:00"
                                    max="9999-12-31T23:59"
                                    defaultValue={task.dueAtDhaka ?? ""}
                                    readOnly={Boolean(task.scheduledAtDhaka)}
                                    className={fieldClass}
                                />
                            </label>
                        </div>
                        {!completed && (
                            <label className="flex items-center gap-2 py-1 text-sm font-medium">
                                <input type="checkbox" name="blocked" checked={blocked} onChange={event => setBlocked(event.target.checked)} className="checkbox checkbox-sm" />
                                Mark as blocked
                            </label>
                        )}
                        <div hidden={!blocked || completed} className="space-y-2">
                            <p className="text-xs text-slate-600">Enter a reason or an incident ticket reference.</p>
                            <label className="block text-xs font-semibold">
                                Blocker reason
                                <textarea name="blockerReason" defaultValue={task.blockerReason ?? ""} maxLength={500} rows={2} className={fieldClass} />
                            </label>
                            <label className="block text-xs font-semibold">
                                Incident ticket
                                <input name="blockerTicket" type="text" defaultValue={task.blockerTicket ?? ""} maxLength={120} className={fieldClass} />
                            </label>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <button type="submit" className="btn btn-sm bg-brand text-brand-ink">{pending ? "Saving..." : "Save follow-up"}</button>
                            <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setRevision(null); setResult(null); }}>Cancel</button>
                        </div>
                    </fieldset>
                </form>
            )}
            {result && (
                <p role={result.success ? "status" : "alert"} className={`mt-2 text-xs ${result.success ? "text-emerald-700" : "text-red-700"}`}>
                    {result.message}
                </p>
            )}
        </section>
    );
}
