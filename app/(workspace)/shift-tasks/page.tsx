import { connection } from "next/server";
import { Suspense } from "react";
import SubmitButton from "../../../components/SubmitButton";
import ShiftTaskWorkspace from "../../../components/ShiftTaskWorkspace";
import { getCurrentShiftKey, getShiftTasks, getTaskAssignees } from "../../../lib/workspace-api";
import {
    addTask,
    generateShiftChecklist,
} from "./actions";

async function ShiftChecklist({ searchParams }: Pick<PageProps<"/shift-tasks">, "searchParams">) {
    await connection();
    const invalidTask = (await searchParams).task === "invalid";

    const shift = await getCurrentShiftKey();
    const [tasks, assignees] = await Promise.all([getShiftTasks(shift.date, shift.name), getTaskAssignees()]);

    const completed = tasks.filter(
        (task) => task.status === "Completed",
    ).length;

    const blocked = tasks.filter(task => task.status === "Blocked").length;
    const inProgress = tasks.filter(task => task.status === "In progress").length;
    const pending = tasks.length - completed - blocked - inProgress;

    const carriedOver = tasks.filter(
        (task) => Boolean(task.carriedOver),
    ).length;

    const percentage =
        tasks.length === 0
            ? 0
            : Math.round((completed / tasks.length) * 100);

    return (
        <div className="space-y-3">
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="h-1 bg-brand" />

                <div className="p-3 sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <p className="font-semibold capitalize">
                                {shift.name} shift · {shift.date}
                            </p>

                            <p className="mt-1 text-xs text-slate-500">
                                Bangladesh time · Asia/Dhaka
                            </p>
                        </div>

                        <form action={generateShiftChecklist}>
                            <SubmitButton
                                label="Generate checklist"
                                pendingLabel="Generating…"
                                className="rounded-lg border-amber-400 bg-brand text-brand-ink hover:bg-amber-400"
                            />
                        </form>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-slate-600">
                            <p className="whitespace-nowrap">Total: <strong className="text-slate-900">{tasks.length}</strong></p>
                            <p className="whitespace-nowrap">Pending: <strong className="text-amber-700">{pending}</strong></p>
                            <p className="whitespace-nowrap">In progress: <strong className="text-blue-700">{inProgress}</strong></p>
                            <p className="whitespace-nowrap">Blocked: <strong className="text-red-700">{blocked}</strong></p>
                            <p className="whitespace-nowrap">Completed: <strong className="text-emerald-700">{completed}</strong></p>
                            <p className="whitespace-nowrap">Carried over: <strong className="text-blue-700">{carriedOver}</strong></p>
                        </div>
                        <div className="flex min-w-52 flex-1 items-center gap-2 text-xs text-slate-500">
                            <span>Shift completion</span>
                            <progress
                                value={completed}
                                max={tasks.length || 1}
                                aria-label="Shift completion"
                                className="progress progress-warning min-w-10 flex-1"
                            />
                            <span>{percentage}%</span>
                        </div>
                    </div>
                </div>

                <div className="border-t border-slate-100 bg-amber-50/50 p-3 sm:p-4">
                    <details open={invalidTask || undefined}>
                        <summary className="cursor-pointer text-sm font-semibold text-slate-800">
                            Add custom task
                        </summary>

                        {invalidTask && (
                            <p role="alert" className="mt-2 text-sm text-red-800">
                                Task name must contain 1–120 characters.
                            </p>
                        )}
                        <form
                            action={addTask}
                            className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end"
                        >
                            <label className="min-w-0 flex-1">
                                <span className="mb-1 block text-sm font-medium">
                                    Task name
                                </span>

                                <input
                                    type="text"
                                    name="name"
                                    required
                                    maxLength={120}
                                    placeholder="Enter a task for this shift…"
                                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-100"
                                />
                            </label>

                            <SubmitButton
                                label="Add task"
                                pendingLabel="Saving…"
                                className="rounded-lg border-amber-400 bg-brand text-brand-ink hover:bg-amber-400"
                            />
                        </form>
                    </details>
                </div>
            </section>

            <ShiftTaskWorkspace
                shiftLabel={`${shift.name} · ${shift.date}`}
                tasks={tasks}
                assignees={assignees}
            />
        </div>
    );
}

export default function ShiftTasksPage({ searchParams }: PageProps<"/shift-tasks">) {
    return (
        <div className="space-y-3 pb-2">
            <header>
                <h1 className="text-2xl font-bold text-slate-900">
                    Shift Tasks
                </h1>

                <p className="mt-2 text-sm text-slate-500">
                    Review your checklist, update task status and record
                    handover notes.
                </p>
            </header>

            <Suspense
                fallback={
                    <div
                        role="status"
                        className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-sm"
                    >
                        Loading shift tasks…
                    </div>
                }
            >
                <ShiftChecklist searchParams={searchParams} />
            </Suspense>
        </div>
    );
}
