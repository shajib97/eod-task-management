import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { getCurrentShiftKey, getPreviousShiftReportStatus, getShiftTasks, reportDeliveryLabels } from "../../../lib/workspace-api";
import { taskReviewFilters } from "../../../lib/shift-readiness";
import RecentTaskActivity from "../../../components/RecentTaskActivity";
import TaskFollowUpSummary from "../../../components/TaskFollowUpSummary";
import TaskStatusBadge from "../../../components/TaskStatusBadge";
import TaskTiming from "../../../components/TaskTiming";

async function DashboardOverview() {
    await connection();

    const shift = await getCurrentShiftKey();
    const [tasks, previousReport] = await Promise.all([
        getShiftTasks(shift.date, shift.name),
        getPreviousShiftReportStatus(shift),
    ]);

    const completedTasks = tasks.filter(
        (task) => task.status === "Completed",
    );

    const openTasks = tasks.filter(
        (task) => task.status !== "Completed",
    );
    const availableTasks = tasks.filter(task => !task.isUpcoming);
    const upcomingCount = tasks.length - availableTasks.length;
    const needsHandoverDetails = openTasks.some(
        (task) => taskReviewFilters.unassigned.matches(task) || taskReviewFilters["missing-notes"].matches(task),
    );

    const carriedOverTasks = tasks.filter(
        (task) => Boolean(task.carriedOver),
    );

    const attentionTasks = openTasks.filter(
        (task) => task.isOverdue || task.status === "Blocked" || task.carriedOver,
    );

    const completionRate =
        tasks.length === 0
            ? 0
            : Math.round(
                (completedTasks.length / tasks.length) * 100,
            );

    const summary = [
        {
            label: "Total tasks",
            count: tasks.length,
            description: "In the current shift",
            accent: "border-amber-400",
            countColor: "text-slate-900",
        },
        {
            label: "Open",
            count: openTasks.length,
            description: "Awaiting completion",
            accent: "border-orange-400",
            countColor: "text-orange-700",
        },
        {
            label: "Completed",
            count: completedTasks.length,
            description: "Finished this shift",
            accent: "border-emerald-400",
            countColor: "text-emerald-700",
        },
        {
            label: "Carried over",
            count: carriedOverTasks.length,
            description: "Received from earlier shifts",
            accent: "border-blue-400",
            countColor: "text-blue-700",
        },
    ];

    return (
        <>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                <p className="capitalize text-slate-600">
                    {shift.name} shift · {shift.date} · Dhaka time
                </p>

                <Link
                    href="/shift-tasks"
                    className="inline-flex items-center justify-center rounded-lg bg-brand text-brand-ink px-4 py-2 text-sm font-semibold hover:bg-amber-400"
                >
                    Open shift tasks
                </Link>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
                {summary.map((item) => (
                    <div
                        key={item.label}
                        className={`rounded-xl border border-slate-200 border-t-4 ${item.accent} bg-white p-3 shadow-sm`}
                    >
                        <dt className="text-sm font-medium text-slate-600">
                            {item.label}
                        </dt>

                        <dd
                            className={`mt-1 text-2xl font-bold leading-tight ${item.countColor}`}
                        >
                            {item.count}
                        </dd>

                        <p className="mt-1 text-xs text-slate-500">
                            {item.description}
                        </p>
                    </div>
                ))}
            </dl>

            <section aria-labelledby="shift-readiness-title" className="mt-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                        <h2 id="shift-readiness-title" className="text-xl font-semibold">Shift readiness</h2>
                        <p className="mt-1 text-sm text-slate-600">
                            {tasks.length === 0 ? "No tasks listed for this shift."
                                : openTasks.length === 0 ? "All tasks are complete."
                                    : needsHandoverDetails ? "Add missing owners and handover notes before shift change."
                                        : "Handover details are up to date."}
                        </p>
                    </div>
                    <Link
                        href={{ pathname: "/reports", query: { date: previousReport.shift.date, shift: previousReport.shift.name } }}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm hover:border-amber-400 hover:bg-amber-50"
                    >
                        <span className="block font-semibold">
                            Previous shift report · {previousReport.deliveryStatus ? reportDeliveryLabels[previousReport.deliveryStatus] : "Not sent"}
                        </span>
                        <span className="text-xs capitalize text-slate-600">
                            {previousReport.shift.name} shift · {previousReport.shift.date}
                        </span>
                    </Link>
                </div>
                <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-7">
                    {Object.entries(taskReviewFilters).map(([review, filter]) => (
                        <li key={review}>
                            <Link
                                href={{ pathname: "/shift-tasks", query: { review } }}
                                className="flex h-full flex-wrap items-center justify-between gap-x-2 rounded-lg border border-slate-200 px-2.5 py-2 text-sm hover:border-amber-400 hover:bg-amber-50"
                            >
                                <span>{filter.label}</span>
                                <span className="font-semibold tabular-nums">{tasks.filter(filter.matches).length}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </section>

            <div className="mt-3 grid grid-cols-1 items-start gap-3 xl:grid-cols-3">
                <div className="min-w-0 space-y-3 xl:col-span-2">
                    <section className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 className="text-xl font-semibold">
                                Needs attention
                            </h2>

                            <Link
                                href="/handovers"
                                className="text-sm font-semibold text-slate-700 underline decoration-amber-400 underline-offset-4 hover:text-slate-950"
                            >
                                View handovers
                            </Link>
                        </div>

                        <p className="mt-1 text-sm text-slate-500">
                            Overdue, blocked, and unfinished carried-over tasks.
                        </p>

                        {attentionTasks.length === 0 ? (
                            <p className="mt-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
                                No tasks need attention.
                            </p>
                        ) : (
                            <ul className="mt-2 space-y-2">
                                {attentionTasks.slice(0, 5).map((task) => (
                                    <li
                                        key={task.id}
                                        className="rounded-lg border border-amber-200 bg-amber-50 p-3"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <p className="font-semibold text-slate-900">
                                                {task.name}
                                            </p>

                                            <TaskStatusBadge status={task.status} />
                                        </div>

                                        {Boolean(task.carriedOver) && <p className="mt-1 text-xs text-slate-600">Carried over</p>}
                                        {taskReviewFilters.unacknowledged.matches(task) && (
                                            <p className="mt-1 text-xs font-semibold text-amber-900">Awaiting acknowledgment</p>
                                        )}
                                        <TaskFollowUpSummary task={task} />

                                        {task.notes && (
                                            <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700 [overflow-wrap:anywhere]">
                                                {task.notes}
                                            </p>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}

                        {attentionTasks.length > 5 && (
                            <p className="mt-3 text-sm text-slate-500">
                                Showing 5 of {attentionTasks.length} tasks.
                                Open Shift Tasks to review the rest.
                            </p>
                        )}
                    </section>

                    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-3">
                            <div>
                                <h2 className="text-xl font-semibold">
                                    Current shift tasks
                                </h2>

                                <p className="mt-1 text-sm text-slate-500">
                                    Task status and handover notes.
                                </p>
                            </div>

                            <Link
                                href="/shift-tasks"
                                className="rounded-lg border border-amber-400 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-amber-50"
                            >
                                Manage tasks
                            </Link>
                        </div>

                        {upcomingCount > 0 && (
                            <p className="px-3 py-2 text-xs text-slate-600">{upcomingCount} upcoming checks · View them in Shift Tasks.</p>
                        )}
                        {availableTasks.length === 0 ? (
                            <p className="p-3 text-slate-600">
                                {tasks.length ? "No checks are available yet." : "No tasks for this shift yet."}
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="table w-full">
                                    <thead className="bg-slate-50 text-slate-600">
                                        <tr>
                                            <th scope="col">Task</th>
                                            <th scope="col">Origin</th>
                                            <th scope="col">Status</th>
                                            <th scope="col">
                                                Timing · Dhaka
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {availableTasks.map((task) => (
                                            <tr key={task.id}>
                                                <td className="min-w-60 align-top">
                                                    <p className="font-medium text-slate-900">
                                                        {task.name}
                                                    </p>
                                                    {task.scheduledAtDhaka && (
                                                        <p className="mt-1 text-xs text-slate-500">Check {task.scheduledAtDhaka.slice(11)}–{task.dueAtDhaka?.slice(11)} Dhaka</p>
                                                    )}

                                                    {task.notes && (
                                                        <p className="mt-2 whitespace-pre-wrap text-sm text-slate-500 [overflow-wrap:anywhere]">
                                                            {task.notes}
                                                        </p>
                                                    )}
                                                </td>

                                                <td className="whitespace-nowrap align-top">
                                                    {Boolean(task.carriedOver) ? (
                                                        <span className="rounded-full bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700">
                                                            Carried over
                                                        </span>
                                                    ) : (
                                                        <span className="text-sm text-slate-600">
                                                            Current shift
                                                        </span>
                                                    )}
                                                </td>

                                                <td className="align-top">
                                                    <TaskStatusBadge status={task.status} />
                                                </td>

                                                <td className="min-w-44 align-top text-sm text-slate-600">
                                                    <TaskTiming startedAtDhaka={task.startedAtDhaka} completedAtDhaka={task.completedAtDhaka} />
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </div>

                <aside className="min-w-0 space-y-3">
                    <Suspense
                        fallback={
                            <div
                                role="status"
                                className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-600 shadow-sm"
                            >
                                Loading recent activity…
                            </div>
                        }
                    >
                        <RecentTaskActivity />
                    </Suspense>
                    <section className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                        <h2 className="text-xl font-semibold">
                            Shift progress
                        </h2>

                        <div className="mt-3 flex items-end justify-between gap-2">
                            <p className="text-4xl font-bold">
                                {completionRate}%
                            </p>

                            <p className="text-sm text-slate-500">
                                completed
                            </p>
                        </div>

                        <progress
                            value={completedTasks.length}
                            max={tasks.length || 1}
                            aria-label="Current shift task completion"
                            className="progress progress-warning mt-2 w-full"
                        />

                        <p className="mt-3 text-sm text-slate-600">
                            {completedTasks.length} of {tasks.length} tasks
                            completed.
                        </p>

                    </section>

                    <section className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                        <h2 className="text-xl font-semibold">
                            Quick access
                        </h2>

                        <div className="mt-2 space-y-2">
                            <Link
                                href="/handovers"
                                className="block rounded-lg border border-slate-200 p-3 hover:border-amber-400 hover:bg-amber-50"
                            >
                                <p className="font-medium">
                                    Handovers
                                </p>
                                <p className="mt-1 text-sm text-slate-500">
                                    Review unfinished work.
                                </p>
                            </Link>

                            <Link
                                href="/reports"
                                className="block rounded-lg border border-slate-200 p-3 hover:border-amber-400 hover:bg-amber-50"
                            >
                                <p className="font-medium">
                                    Shift reports
                                </p>
                                <p className="mt-1 text-sm text-slate-500">
                                    Review and manually email reports.
                                </p>
                            </Link>

                            <Link
                                href="/task-history"
                                className="block rounded-lg border border-slate-200 p-3 hover:border-amber-400 hover:bg-amber-50"
                            >
                                <p className="font-medium">
                                    Task history
                                </p>
                                <p className="mt-1 text-sm text-slate-500">
                                    Review recorded task activity.
                                </p>
                            </Link>
                        </div>
                    </section>
                </aside>
            </div>
        </>
    );
}

export default function DashboardPage() {
    return (
        <>
            <h1 className="text-2xl font-bold">Dashboard</h1>

            <Suspense
                fallback={
                    <p role="status" className="mt-2 text-slate-600">
                        Loading shift overview…
                    </p>
                }
            >
                <DashboardOverview />
            </Suspense>
        </>
    );
}
