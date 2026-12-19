import { Suspense } from "react";
import { connection } from "next/server";
import { WorkspaceRequestError } from "../../../lib/backend";
import { requireOperator } from "../../../lib/permissions";
import {
    getCurrentShiftKey, getShiftReport, getReportDeliveryStatus, getReportSnapshot, reportDeliveryLabels,
    type ReportException, type ReportSnapshot, type ShiftKey,
} from "../../../lib/workspace-api";
import ReportFileControls from "../../../components/ReportFileControls";
import ReportDeliveryReview from "../../../components/ReportDeliveryReview";
import TaskFollowUpSummary from "../../../components/TaskFollowUpSummary";
import TaskStatusBadge from "../../../components/TaskStatusBadge";
import TaskTiming from "../../../components/TaskTiming";

type SearchParams = Promise<{
    date?: string | string[];
    shift?: string | string[];
    email?: string | string[];
    format?: string | string[];
}>;

function isValidDate(value: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00Z`);

    return (
        Number(value.slice(0, 4)) >= 1000 &&
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
    );
}

function ReportExceptions({ exceptions }: { exceptions: ReportException[] }) {
    return (
        <section className="space-y-2" aria-label="Shift report exceptions">
            <h3 className="font-semibold">Exceptions</h3>
            {exceptions.length === 0 ? (
                <p className="text-sm text-slate-600">No exceptions recorded.</p>
            ) : (
                <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                    {exceptions.map(task => (
                        <li key={task.id} className="space-y-1 px-3 py-2 text-sm [overflow-wrap:anywhere]">
                            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                                <span className="font-semibold">#{task.id} {task.name}</span>
                                <span className="font-medium text-red-700">{task.reasons.join(" · ")}</span>
                                <span className="text-xs text-slate-600">{task.status}</span>
                            </div>
                            <TaskFollowUpSummary task={{ ...task, isOverdue: Number(task.overdue) }} />
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

function ExcelReportPreview({ snapshot }: { snapshot: ReportSnapshot }) {
    const { shift, tasks, legacyText } = snapshot;
    const headers = ["Task ID", "Task", "Status", "Origin", "Started at (Dhaka)", "Completed at (Dhaka)", "Handed to", "Owner", "Due (Dhaka)", "Blocker", "Ticket", "Notes"];
    return (
        <>
            <p className="mb-2 text-sm text-slate-600">
                {shift.date} · <span className="capitalize">{shift.name} shift</span> · Asia/Dhaka
            </p>
            {tasks === null ? (
                <pre className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3 font-sans text-sm [overflow-wrap:anywhere]">{legacyText}</pre>
            ) : (
                <>
                    <ReportExceptions exceptions={snapshot.exceptions ?? []} />
                    <h3 className="mt-3 font-semibold">Full task list</h3>
                    <p className="mb-2 mt-1 text-sm text-slate-600">
                        Total: {tasks.length} · Completed: {tasks.filter(task => task.reportStatus === "Completed").length}
                        {" · "}Pending: {tasks.filter(task => task.reportStatus === "Pending").length}
                        {" · "}In progress: {tasks.filter(task => task.reportStatus === "In progress").length}
                        {" · "}Blocked: {tasks.filter(task => task.reportStatus === "Blocked").length}
                        {" · "}Handed over: {tasks.filter(task => task.reportStatus === "Handed over").length}
                        {" · "}Missed: {tasks.filter(task => task.reportStatus === "Missed").length}
                    </p>
                    {tasks.length ? (
                        <div className="overflow-x-auto rounded-lg border border-slate-200">
                            <table className="table w-full">
                                <caption className="sr-only">Shift report worksheet</caption>
                                <thead className="bg-slate-50 text-slate-600">
                                    <tr>{headers.map(label => <th key={label} scope="col">{label}</th>)}</tr>
                                </thead>
                                <tbody>
                                    {tasks.map((task, index) => (
                                        <tr key={`${task.id}-${index}`}>
                                            <td>{task.id}</td>
                                            <td className="min-w-40 font-medium [overflow-wrap:anywhere]">{task.name}</td>
                                            <td className="whitespace-nowrap">{task.reportStatus}</td>
                                            <td>{task.carriedIn ? "Earlier shift" : "Current shift"}</td>
                                            <td>{task.startedAtDhaka}</td>
                                            <td>{task.completedAtDhaka}</td>
                                            <td>{[task.nextShiftDate, task.nextShiftName].filter(Boolean).join(" ")}</td>
                                            <td className="min-w-36 [overflow-wrap:anywhere]">{task.ownerEmail}</td>
                                            <td className="whitespace-nowrap">{task.dueAtDhaka?.replace("T", " ")}</td>
                                            <td className="min-w-44 whitespace-pre-wrap [overflow-wrap:anywhere]">{task.blockerReason}</td>
                                            <td className="min-w-28 [overflow-wrap:anywhere]">{task.blockerTicket}</td>
                                            <td className="min-w-44 whitespace-pre-wrap [overflow-wrap:anywhere]">{task.notes}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : <p className="text-sm text-slate-600">No tasks recorded for this shift.</p>}
                </>
            )}
        </>
    );
}

async function ShiftReport({
    searchParams,
}: {
    searchParams: SearchParams;
}) {
    await connection();

    const params = await searchParams;
    const current = await getCurrentShiftKey();

    const date =
        typeof params.date === "string" && isValidDate(params.date)
            ? params.date
            : current.date;

    const shiftName =
        params.shift === "morning" ||
            params.shift === "evening" ||
            params.shift === "night"
            ? params.shift
            : current.name;

    const selectedShift: ShiftKey = {
        date,
        name: shiftName,
    };

    const nextDay = new Date(`${date}T00:00:00Z`);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    const nextDate = nextDay.toISOString().split("T")[0];

    const shiftPeriod =
        shiftName === "morning"
            ? `${date} · 8:00 AM – 3:00 PM`
            : shiftName === "evening"
                ? `${date} · 3:00 PM – 10:00 PM`
                : `${date} · 10:00 PM → ${nextDate} · 8:00 AM`;

    const [access, delivery, report] = await Promise.all([
        requireOperator(),
        getReportDeliveryStatus(selectedShift),
        Promise.all([getShiftReport(selectedShift), getReportSnapshot(selectedShift)]).catch((error: unknown) => {
            if (error instanceof WorkspaceRequestError && error.code === "REPORT_INPUT_LIMIT") return null;
            throw error;
        }),
    ]);
    const [tasks, snapshot] = report ?? [[], null];
    const deliveryReview = access.role === "admin" && delivery?.deliveryStatus === "Uncertain" && (
        <ReportDeliveryReview key={delivery.attempts} shift={selectedShift} attempts={delivery.attempts} recipients={delivery.recipientEmails} />
    );

    const shiftOrder = {
        morning: 0,
        evening: 1,
        night: 2,
    };

    const hasEnded =
        date < current.date ||
        (date === current.date &&
            shiftOrder[shiftName] < shiftOrder[current.name]);

    const reportIsPending = delivery?.deliveryStatus === "Pending";
    const canSend = hasEnded && (!delivery || reportIsPending);
    const initialFormat = params.format === "xlsx" || params.format === "pdf"
        ? params.format
        : delivery?.attachmentFormat ?? "pdf";
    const deliveryLabel = delivery ? reportDeliveryLabels[delivery.deliveryStatus] : "Not sent";

    const deliveryColor = !delivery || reportIsPending
        ? "bg-slate-100 text-slate-700"
        : delivery.deliveryStatus === "Sent"
            ? "bg-emerald-100 text-emerald-800"
            : "bg-amber-100 text-amber-900";

    const emailMessages: Record<string, string> = {
        sent: "The email server accepted the report for all recipients.",
        "already-sent": "This shift report has already been sent.",
        "not-ended": "You can send this report after the shift ends.",
        busy: "This shift report is being processed. Try again shortly.",
        review: "This submission needs administrator review before retrying.",
        recipients: "Ask an administrator to configure valid report recipients in Settings.",
        smtp: "Email sending is not configured correctly. Contact an administrator.",
        failed: "Submission could not be completed. Check its saved status before retrying.",
        invalid: "The selected date or shift is invalid.",
        "invalid-format": "Choose PDF or Excel before sending.",
        changed: "The report changed since you opened this page. Review the updated preview before sending.",
        "too-large": "This report exceeds the export limits.",
        "review-confirm": "Select an outcome and confirm that you checked every recipient.",
        "review-stale": "The delivery changed before this review was saved. Check its current status.",
        "reviewed-delivered": "Delivery recorded as verified by an administrator.",
        "reviewed-queued": "Retry authorized. The report is queued for sending.",
    };

    const emailMessage =
        typeof params.email === "string" &&
            Object.prototype.hasOwnProperty.call(emailMessages, params.email)
            ? emailMessages[params.email]
            : undefined;

    const summary = [
        {
            label: "Total tasks",
            count: tasks.length,
            accent: "border-amber-400",
        },
        {
            label: "Completed",
            count: tasks.filter(
                (task) => task.reportStatus === "Completed",
            ).length,
            accent: "border-emerald-400",
        },
        {
            label: "Pending",
            count: tasks.filter(
                (task) => task.reportStatus === "Pending",
            ).length,
            accent: "border-orange-400",
        },
        {
            label: "In progress",
            count: tasks.filter(task => task.reportStatus === "In progress").length,
            accent: "border-blue-400",
        },
        {
            label: "Blocked",
            count: tasks.filter(task => task.reportStatus === "Blocked").length,
            accent: "border-red-200",
        },
        {
            label: "Handed over",
            count: tasks.filter(
                (task) => task.reportStatus === "Handed over",
            ).length,
            accent: "border-blue-400",
        },
        {
            label: "Missed checks",
            count: tasks.filter(task => task.reportStatus === "Missed").length,
            accent: "border-red-400",
        },
    ];

    const filters = (
        <>
            <form
                key={`filters-${date}-${shiftName}`}
                action="/reports"
                method="get"
                className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
            >
                <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-slate-600">
                        Shift start date
                    </span>

                    <input
                        type="date"
                        name="date"
                        required
                        min="1000-01-01"
                        max="9999-12-31"
                        defaultValue={date}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                </label>

                <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-slate-600">
                        Shift
                    </span>

                    <select
                        name="shift"
                        defaultValue={shiftName}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                        <option value="morning">Morning</option>
                        <option value="evening">Evening</option>
                        <option value="night">Night</option>
                    </select>
                </label>

                <button
                    type="submit"
                    className="rounded-lg bg-brand text-brand-ink px-4 py-2 text-sm font-semibold hover:bg-amber-400"
                >
                    View report
                </button>

                <p className="text-xs text-slate-500 sm:ml-auto">
                    All times shown in Asia/Dhaka
                </p>
            </form>
        </>
    );

    if (snapshot === null) {
        return (
            <div className="mt-3 space-y-3">
                {filters}
                <p role="status" className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
                    This shift has too much report data to export. Select another shift or contact an administrator.
                </p>
                {emailMessage && <p role="status" className="text-sm">{emailMessage}</p>}
                {deliveryReview}
            </div>
        );
    }

    return (
        <div className="mt-3 space-y-3">
            {filters}
            <section className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                        <h2 className="text-xl font-bold capitalize">
                            {shiftName} shift report
                        </h2>

                        <p className="mt-2 text-sm text-slate-600">
                            {shiftPeriod} · Dhaka time
                        </p>
                    </div>

                    <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${hasEnded
                                ? "bg-slate-100 text-slate-700"
                                : "bg-amber-100 text-amber-900"
                            }`}
                    >
                        {hasEnded ? "Shift ended" : "Current or upcoming shift"}
                    </span>
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-7">
                    {summary.map((item) => (
                        <div
                            key={item.label}
                            className={`rounded-lg border border-slate-200 border-t-4 ${item.accent} p-3`}
                        >
                            <dt className="text-xs font-medium text-slate-500">
                                {item.label}
                            </dt>

                            <dd className="mt-1 text-2xl font-bold">
                                {item.count}
                            </dd>
                        </div>
                    ))}
                </dl>
            </section>

            <div className="grid items-start gap-3 xl:grid-cols-3">
                <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm xl:col-span-2">
                    <div className="border-b border-slate-100 p-3">
                        <h2 className="text-lg font-semibold">
                            Shift task report
                        </h2>

                        <p className="mt-1 text-xs text-slate-500">
                            Task details for this shift. Handed-over tasks show the progress recorded at transfer.
                        </p>
                    </div>

                    {snapshot.tasks !== null && (
                        <div className="border-b border-slate-100 p-3">
                            <ReportExceptions exceptions={snapshot.exceptions ?? []} />
                        </div>
                    )}

                    {tasks.length === 0 ? (
                        <p className="px-3 py-5 text-center text-sm text-slate-600">
                            No tasks recorded for this shift.
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="table w-full">
                                <thead className="bg-slate-50">
                                    <tr>
                                        <th scope="col">Task</th>
                                        <th scope="col">Status</th>
                                        <th scope="col">
                                            Timing · Dhaka
                                        </th>
                                        <th scope="col">Handed to</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {tasks.map(task => (
                                        <tr key={task.id}>
                                            <td className="min-w-56 align-top">
                                                <p className="font-medium">
                                                    {task.name}
                                                </p>

                                                {Boolean(task.carriedIn) && (
                                                    <p className="mt-1 text-xs text-blue-700">
                                                        Received from an earlier shift
                                                    </p>
                                                )}
                                                <TaskFollowUpSummary task={task} />

                                                {task.notes && (
                                                    <details className="mt-2">
                                                        <summary className="cursor-pointer text-xs font-medium text-slate-600">
                                                            View note
                                                        </summary>

                                                        <p className="mt-2 whitespace-pre-wrap rounded-lg bg-amber-50 p-3 text-sm text-slate-700 [overflow-wrap:anywhere]">
                                                            {task.notes}
                                                        </p>
                                                    </details>
                                                )}
                                            </td>

                                            <td className="align-top">
                                                <TaskStatusBadge status={task.reportStatus} />
                                            </td>

                                            <td className="min-w-40 align-top text-xs text-slate-600">
                                                <TaskTiming startedAtDhaka={task.startedAtDhaka} completedAtDhaka={task.completedAtDhaka} />
                                            </td>

                                            <td className="min-w-32 align-top text-xs text-slate-600">
                                                {task.nextShiftName ? (
                                                    <>
                                                        <p className="capitalize">
                                                            {task.nextShiftName}
                                                        </p>
                                                        <p className="mt-1">
                                                            {task.nextShiftDate}
                                                        </p>
                                                    </>
                                                ) : (
                                                    "—"
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                <aside className="min-w-0 space-y-3">
                    <section className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 className="text-lg font-semibold">
                                Report files and email
                            </h2>

                            <span
                                className={`rounded-full px-3 py-1 text-xs font-semibold ${deliveryColor}`}
                            >
                                {deliveryLabel}
                            </span>
                        </div>

                        <p className="mt-1 text-sm text-slate-600">
                            {delivery ? "Files use the saved report snapshot." : "Files use the current shift data."}
                        </p>

                        <ReportFileControls
                            key={`${date}-${shiftName}-${initialFormat}`}
                            shift={selectedShift}
                            revision={snapshot.revision}
                            initialFormat={initialFormat}
                            canSend={canSend}
                            excelPreview={<ExcelReportPreview snapshot={snapshot} />}
                        />

                        {delivery && (
                            <dl className="mt-2 space-y-3 border-t border-slate-100 pt-3 text-sm">
                                {!reportIsPending && (
                                    <div>
                                        <dt className="text-xs text-slate-500">Delivery format</dt>
                                        <dd className="mt-1 font-medium">
                                            {delivery.attachmentFormat === "pdf" ? "PDF"
                                                : delivery.attachmentFormat === "xlsx" ? "Excel"
                                                    : "Plain text"}
                                        </dd>
                                    </div>
                                )}
                                <div>
                                    <dt className="text-xs text-slate-500">
                                        Requested by
                                    </dt>
                                    <dd className="mt-1 font-medium">
                                        {delivery.requestedByEmail ?? "Not recorded"}
                                    </dd>
                                </div>

                                <div>
                                    <dt className="text-xs text-slate-500">
                                        Requested at · Dhaka
                                    </dt>
                                    <dd className="mt-1">
                                        {delivery.requestedAtDhaka ?? "—"}
                                    </dd>
                                </div>

                                <div>
                                    <dt className="text-xs text-slate-500">
                                        Email server accepted at · Dhaka
                                    </dt>
                                    <dd className="mt-1">
                                        {delivery.sentAtDhaka ?? "—"}
                                    </dd>
                                </div>
                            </dl>
                        )}

                        {emailMessage && (
                            <p
                                role="status"
                                className="mt-2 rounded-lg bg-slate-100 p-3 text-sm text-slate-700"
                            >
                                {emailMessage}
                            </p>
                        )}

                        {delivery?.verifiedAtDhaka ? (
                            <p className="mt-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
                                Administrator verified delivery · {delivery.verifiedAtDhaka} Dhaka
                            </p>
                        ) : delivery?.deliveryStatus === "Sent" ? (
                            <p className="mt-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
                                Accepted for all recipients. Inbox delivery
                                is not confirmed by the application.
                            </p>
                        ) : delivery && !reportIsPending ? (
                            <p className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                                {delivery.lastError ?? "A submission already exists. Refresh to check its status."}
                            </p>
                        ) : canSend ? (
                            <p className="mt-2 text-xs leading-5 text-slate-500">
                                {reportIsPending
                                    ? "Sends the saved report to its original recipients."
                                    : "Sends to the recipients configured by your administrator."}
                            </p>
                        ) : (
                            <p className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                                Sending becomes available after this
                                shift ends.
                            </p>
                        )}
                        {deliveryReview}
                    </section>

                    {delivery && (
                        <details
                            key={`snapshot-${date}-${shiftName}`}
                            className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
                        >
                            <summary className="cursor-pointer font-semibold">
                                {delivery.deliveryStatus === "Sent"
                                    ? "View sent report details"
                                    : "View saved report details"}
                            </summary>

                            <p className="mt-3 text-xs leading-5 text-slate-500">
                                {reportIsPending
                                    ? "Saved when the report was queued."
                                    : "Saved before sending."} Later task or note changes do not alter this content.
                            </p>

                            <dl className="mt-2 space-y-2 text-sm">
                                <div>
                                    <dt className="text-xs font-semibold text-slate-500">
                                        Recipients
                                    </dt>
                                    <dd className="mt-1 [overflow-wrap:anywhere]">
                                        {delivery.recipientEmails}
                                    </dd>
                                </div>

                                <div>
                                    <dt className="text-xs font-semibold text-slate-500">
                                        Subject
                                    </dt>
                                    <dd className="mt-1 [overflow-wrap:anywhere]">
                                        {delivery.reportSubject}
                                    </dd>
                                </div>
                            </dl>

                        </details>
                    )}
                </aside>
            </div>
        </div>
    );
}

export default function ReportsPage({
    searchParams,
}: {
    searchParams: SearchParams;
}) {
    return (
        <>
            <h1 className="text-2xl font-bold">
                Shift Reports
            </h1>

            <p className="mt-2 text-sm text-slate-500">
                Review shift work, handovers and manually submitted reports.
                Night shifts use the date they started.
            </p>

            <Suspense
                fallback={
                    <p
                        role="status"
                        className="mt-3 rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-600"
                    >
                        Loading report…
                    </p>
                }
            >
                <ShiftReport searchParams={searchParams} />
            </Suspense>
        </>
    );
}
