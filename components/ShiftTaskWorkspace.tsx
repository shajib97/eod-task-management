"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import TaskNotes from "./TaskNotes";
import TaskFollowUpEditor from "./TaskFollowUpEditor";
import HandoverAcknowledgment from "./HandoverAcknowledgment";
import TaskStatusBadge from "./TaskStatusBadge";
import type { ShiftTask, TaskAssignee } from "../lib/workspace-api";
import { taskReviewFilters, type TaskReview } from "../lib/shift-readiness";
import SubmitButton from "./SubmitButton";
import TaskActionForm from "./TaskActionForm";
import { removeShiftTask, updateTaskStatus } from "../app/(workspace)/shift-tasks/actions";

interface Props {
    tasks: ShiftTask[];
    assignees: TaskAssignee[];
    shiftLabel: string;
    review?: TaskReview;
}

function nextTaskAction(task: ShiftTask) {
    if (task.isUpcoming) return null;
    if (task.status === "Completed") return { status: "Pending", label: "Reopen task", action: "Reopen" };
    if (task.status === "In progress" || (task.status === "Blocked" && task.startedAtDhaka)) {
        return { status: "Completed", label: "Mark complete", action: "Complete" };
    }
    if (task.status === "Blocked") return { status: "In progress", label: "Unblock and start", action: "Unblock and start" };
    if (task.startedAtDhaka) return { status: "In progress", label: "Resume task", action: "Resume" };
    return { status: "In progress", label: "Start task", action: "Start" };
}

export default function ShiftTaskWorkspace({
    tasks,
    assignees,
    shiftLabel,
    review,
}: Props) {
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("All");
    const [origin, setOrigin] = useState("All");
    const [showUpcoming, setShowUpcoming] = useState(Boolean(review));
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [taskToRemove, setTaskToRemove] = useState<Pick<ShiftTask, "id" | "name"> | null>(null);
    const [isRemoving, startRemoval] = useTransition();
    const removalDialog = useRef<HTMLDialogElement>(null);
    const reviewFilter = review ? taskReviewFilters[review] : undefined;
    const upcomingCount = tasks.filter(task => Boolean(task.isUpcoming)).length;

    const filteredTasks = tasks.filter((task) => {
        if (!showUpcoming && task.isUpcoming) return false;
        if (reviewFilter && !reviewFilter.matches(task)) return false;
        const query = search.trim().toLowerCase();

        const matchesSearch =
            task.name.toLowerCase().includes(query) ||
            (task.notes ?? "").toLowerCase().includes(query) ||
            (task.ownerEmail ?? "").toLowerCase().includes(query) ||
            (task.blockerTicket ?? "").toLowerCase().includes(query);

        const matchesStatus =
            status === "All" || task.status === status;

        const matchesOrigin =
            origin === "All" ||
            (origin === "Carried over" && Boolean(task.carriedOver)) ||
            (origin === "Current shift" && !task.carriedOver);

        return matchesSearch && matchesStatus && matchesOrigin;
    });

    const selectedTask =
        filteredTasks.find((task) => task.id === selectedId) ??
        filteredTasks[0] ??
        null;
    const statusAction = selectedTask && nextTaskAction(selectedTask);

    function clearFilters() {
        setSearch("");
        setStatus("All");
        setOrigin("All");
        setShowUpcoming(false);
    }

    function confirmRemoval(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!taskToRemove || isRemoving) return;
        const data = new FormData();
        data.set("id", String(taskToRemove.id));
        removalDialog.current?.close();
        startRemoval(async () => {
            try {
                const result = await removeShiftTask(data);
                if (result.success) toast.success(result.message);
                else toast.error(result.message);
            } catch {
                toast.error("The task could not be removed. Try again.");
            }
        });
    }

    return (
        <div className="space-y-3">
            <section
                aria-label="Task filters"
                className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
            >
                <div className="grid grid-cols-2 gap-2 @min-[40rem]:grid-cols-4">
                    <label className="col-span-2">
                        <span className="mb-1 block text-xs font-semibold text-slate-600">
                            Search tasks
                        </span>

                        <input
                            type="search"
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                            placeholder="Search tasks, notes, owners, or tickets"
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-100"
                        />
                    </label>

                    <label>
                        <span className="mb-1 block text-xs font-semibold text-slate-600">
                            Status
                        </span>

                        <select
                            value={status}
                            onChange={(event) =>
                                setStatus(event.target.value)
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                            <option value="All">All statuses</option>
                            <option value="Pending">Pending</option>
                            <option value="In progress">In progress</option>
                            <option value="Blocked">Blocked</option>
                            <option value="Completed">Completed</option>
                        </select>
                    </label>

                    <label>
                        <span className="mb-1 block text-xs font-semibold text-slate-600">
                            Origin
                        </span>

                        <select
                            value={origin}
                            onChange={(event) =>
                                setOrigin(event.target.value)
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                            <option value="All">All origins</option>
                            <option value="Current shift">
                                Current shift
                            </option>
                            <option value="Carried over">
                                Carried over
                            </option>
                        </select>
                    </label>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <p
                        role="status"
                        className="text-xs text-slate-500"
                    >
                        Showing {filteredTasks.length} of {tasks.length} tasks
                        {reviewFilter && ` · ${reviewFilter.label}`}
                    </p>
                    {upcomingCount > 0 && (
                        <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                            <input type="checkbox" checked={showUpcoming} onChange={event => setShowUpcoming(event.target.checked)} className="checkbox checkbox-xs" />
                            Show upcoming checks ({upcomingCount})
                        </label>
                    )}

                    {reviewFilter ? (
                        <Link href="/shift-tasks" className="text-xs font-semibold text-slate-700 underline underline-offset-4">
                            Clear filters
                        </Link>
                    ) : (
                        <button
                            type="button"
                            onClick={clearFilters}
                            className="text-xs font-semibold text-slate-700 underline underline-offset-4"
                        >
                            Clear filters
                        </button>
                    )}
                </div>
            </section>

            <div className="grid items-start gap-3 @min-[52rem]:grid-cols-5">
                <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm @min-[52rem]:col-span-3">
                    <div className="border-b border-slate-100 p-3">
                        <h2 className="font-semibold">
                            Shift tasks
                        </h2>

                        <p className="mt-1 text-xs text-slate-500">
                            Select a task to view its notes and actions.
                        </p>
                    </div>

                    {filteredTasks.length === 0 ? (
                        <div className="px-3 py-6 text-center">
                            <p className="font-medium text-slate-700">
                                {tasks.length === 0
                                    ? "No tasks for this shift yet."
                                    : "No tasks match your filters."}
                            </p>

                            <p className="mt-2 text-sm text-slate-500">
                                {tasks.length === 0
                                    ? "Generate the checklist or add a custom task above."
                                    : "Try another search or clear the filters."}
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="table w-full">
                                <thead className="bg-slate-50">
                                    <tr>
                                        <th scope="col">Task</th>
                                        <th scope="col">Origin</th>
                                        <th scope="col">Status</th>
                                        <th scope="col"><span className="sr-only">Actions</span></th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {filteredTasks.map((task) => {
                                        const selected =
                                            selectedTask?.id === task.id;

                                        return (
                                            <tr
                                                key={task.id}
                                                onClick={() => setSelectedId(task.id)}
                                                className={
                                                    selected
                                                        ? "cursor-pointer bg-amber-50"
                                                        : "cursor-pointer hover:bg-slate-50"
                                                }
                                            >
                                                <td className="min-w-48 align-top">
                                                    <button
                                                        type="button"
                                                        aria-pressed={selected}
                                                        aria-controls="task-details"
                                                        className="rounded text-left font-semibold text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                                                    >
                                                        {task.name}
                                                    </button>

                                                    <p className="mt-1 text-xs text-slate-500">
                                                        Task #{task.id}
                                                    </p>
                                                    {task.ownerEmail && <p className="mt-1 text-xs text-slate-600 [overflow-wrap:anywhere]">{task.ownerEmail}</p>}
                                                    {Boolean(task.isOverdue) && <p className="mt-1 text-xs font-semibold text-red-700">Overdue</p>}
                                                    {task.scheduledAtDhaka && (
                                                        <p className="mt-1 text-xs font-medium text-slate-600">
                                                            Check {task.scheduledAtDhaka.slice(11)}–{task.dueAtDhaka?.slice(11)} Dhaka
                                                            {Boolean(task.isUpcoming) && " · Upcoming"}
                                                        </p>
                                                    )}
                                                    {!task.scheduledAtDhaka && task.dueAtDhaka && (
                                                        <p className="mt-1 text-xs text-slate-600">Due {task.dueAtDhaka.replace("T", " ")} Dhaka</p>
                                                    )}
                                                </td>

                                                <td className="align-top text-xs text-slate-600">
                                                    {task.carriedOver
                                                        ? "Carried over"
                                                        : "Current shift"}
                                                </td>

                                                <td className="align-top">
                                                    <TaskStatusBadge status={task.status} />
                                                </td>

                                                <td className="w-1 align-top">
                                                    <button
                                                        type="button"
                                                        disabled={isRemoving}
                                                        onClick={(event) => {
                                                            event.stopPropagation();
                                                            setTaskToRemove(task);
                                                            removalDialog.current?.showModal();
                                                        }}
                                                        aria-label={`Remove ${task.name} from this shift`}
                                                        aria-haspopup="dialog"
                                                        title="Remove from this shift"
                                                        className="grid size-8 cursor-pointer place-items-center rounded-md text-lg font-semibold leading-none text-slate-600 hover:bg-red-100 hover:text-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:cursor-wait disabled:opacity-50"
                                                    >
                                                        <span aria-hidden="true">×</span>
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                <aside
                    id="task-details"
                    aria-label="Selected task details"
                    className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm @min-[52rem]:col-span-2"
                >
                    {selectedTask ? (
                        <>
                            <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                                Task details
                            </p>

                            <h2 className="mt-2 text-xl font-bold text-slate-900 [overflow-wrap:anywhere]">
                                {selectedTask.name}
                            </h2>

                            <p className="mt-1 text-xs text-slate-500">
                                Task #{selectedTask.id}
                            </p>

                            <dl className="mt-3 grid grid-cols-2 gap-3 border-y border-slate-100 py-3 text-sm">
                                <div>
                                    <dt className="text-xs text-slate-500">
                                        Status
                                    </dt>

                                    <dd className="mt-1">
                                        <TaskStatusBadge status={selectedTask.status} />
                                    </dd>
                                </div>

                                <div>
                                    <dt className="text-xs text-slate-500">
                                        Origin
                                    </dt>

                                    <dd className="mt-1 font-medium">
                                        {selectedTask.carriedOver
                                            ? "Previous shift"
                                            : "Current shift"}
                                    </dd>
                                </div>

                                <div className="col-span-2">
                                    <dt className="text-xs text-slate-500">
                                        Current shift
                                    </dt>

                                    <dd className="mt-1 capitalize">
                                        {shiftLabel}
                                    </dd>
                                </div>

                                <div>
                                    <dt className="text-xs text-slate-500">Started at · Dhaka</dt>
                                    <dd className="mt-1">
                                        {selectedTask.startedAtDhaka ?? (selectedTask.status === "Completed" ? "Not recorded" : "Not started")}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-xs text-slate-500">Completed at · Dhaka</dt>
                                    <dd className="mt-1">{selectedTask.completedAtDhaka ?? "—"}</dd>
                                </div>
                            </dl>
                            <TaskFollowUpEditor key={selectedTask.id} task={selectedTask} assignees={assignees} />
                            <HandoverAcknowledgment key={selectedTask.handoverId} task={selectedTask} />
                        </>
                    ) : (
                        <p className="py-4 text-center text-sm text-slate-500">
                            Task details appear here when a task is available.
                        </p>
                    )}

                    {/* Keep editors mounted even when filters show no tasks. */}
                    <section hidden={!selectedTask} className="mt-3">
                        <h3 className="text-sm font-semibold">
                            Progress and handover notes
                        </h3>

                        {tasks.map((task) => (
                            <div
                                key={task.id}
                                hidden={task.id !== selectedTask?.id}
                            >
                                <TaskNotes
                                    taskId={task.id}
                                    taskName={task.name}
                                    notes={task.notes}
                                />
                            </div>
                        ))}
                    </section>

                    {Boolean(selectedTask?.isUpcoming) && (
                        <p className="mt-3 rounded-lg bg-slate-100 p-2 text-sm text-slate-600">
                            This check opens at {selectedTask?.scheduledAtDhaka?.replace("T", " ")} Dhaka.
                        </p>
                    )}
                    {selectedTask && statusAction && (
                        <div className="mt-3 border-t border-slate-100 pt-3">
                            <TaskActionForm action={updateTaskStatus}>
                                <input
                                    type="hidden"
                                    name="id"
                                    value={selectedTask.id}
                                />

                                <input type="hidden" name="status" value={statusAction.status} />
                                <input type="hidden" name="revision" value={selectedTask.followUpRevision} />

                                <SubmitButton
                                    label={statusAction.label}
                                    pendingLabel="Saving…"
                                    ariaLabel={`${statusAction.action}: ${selectedTask.name}`}
                                    className="w-full rounded-lg border-amber-400 bg-brand text-brand-ink hover:bg-amber-400"
                                />
                            </TaskActionForm>
                        </div>
                    )}
                </aside>
            </div>
            <dialog
                ref={removalDialog}
                aria-labelledby="remove-task-title"
                aria-describedby="remove-task-description"
                className="fixed top-1/2 right-auto bottom-auto left-1/2 m-0 max-h-[85dvh] w-[calc(100%_-_2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl backdrop:bg-black/50"
            >
                <h2 id="remove-task-title" className="text-lg font-semibold">Remove task?</h2>
                <p id="remove-task-description" className="mt-2 text-sm text-slate-600 [overflow-wrap:anywhere]">
                    Remove <strong className="text-slate-900">{taskToRemove?.name}</strong> from this shift’s checklist?
                </p>
                <form onSubmit={confirmRemoval} className="mt-5 flex flex-wrap justify-end gap-2">
                    <button
                        type="button"
                        autoFocus
                        onClick={() => removalDialog.current?.close()}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-amber-500"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={!taskToRemove || isRemoving}
                        className="rounded-lg bg-[#a62b37] px-3 py-2 text-sm font-semibold text-[#fff] hover:bg-[#8b1e2a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 disabled:opacity-60"
                    >
                        Remove task
                    </button>
                </form>
            </dialog>
        </div>
    );
}
