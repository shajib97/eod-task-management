import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "../../../lib/permissions";
import { getAuditEvents, type AuditEvent } from "../../../lib/workspace-api";

const categories = {
    auth: "Authentication",
    access: "User access",
    tasks: "Shift tasks",
    templates: "Task templates",
    reports: "Reports",
    settings: "Settings",
    audit: "Audit log",
};

const outcomes = {
    success: { label: "Succeeded", color: "bg-emerald-100 text-emerald-800" },
    denied: { label: "Denied", color: "bg-red-100 text-red-700" },
    failure: { label: "Failed", color: "bg-red-100 text-red-700" },
    started: { label: "Started", color: "bg-blue-50 text-blue-700" },
    uncertain: { label: "Uncertain", color: "bg-amber-100 text-amber-900" },
};

const actionLabels: Record<string, string> = {
    "auth.sign_in": "Sign-in attempt",
    "auth.session_ended": "Session ended",
    "auth.password_set": "Password set",
    "auth.password_reset": "Password reset",
    "access.approved": "Work email approved",
    "access.activated": "Access activated",
    "access.deactivated": "Access deactivated",
    "access.removed": "Approval removed",
    "access.invitation": "Invitation email",
    "access.admin_denied": "Admin access denied",
    "tasks.created": "Task created",
    "tasks.removed": "Task removed from shift",
    "tasks.status_changed": "Task status changed",
    "tasks.notes_changed": "Task notes changed",
    "tasks.follow_up_changed": "Task follow-up changed",
    "tasks.checklist_generated": "Checklist generation",
    "tasks.handed_over": "Tasks handed over",
    "tasks.handover_acknowledged": "Handover acknowledged",
    "templates.created": "Template created",
    "templates.renamed": "Template renamed",
    "templates.status_changed": "Template status changed",
    "templates.schedule_changed": "Template schedule changed",
    "templates.holiday_saved": "Checklist holiday saved",
    "templates.holiday_removed": "Checklist holiday removed",
    "templates.bulk_imported": "Task templates imported",
    "templates.reordered": "Checklist reordered",
    "reports.queued": "Report queued",
    "reports.delivery": "Report email delivery",
    "reports.reviewed": "Report delivery reviewed",
    "settings.report_email_changed": "Report email settings changed",
    "audit.viewed": "Audit log viewed",
};

const dhakaTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "medium",
});
const fieldClass = "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";

function readable(value: string) {
    return value.replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " ").replace(/^./, first => first.toUpperCase());
}

function eventLabel(event: AuditEvent) {
    if (event.action === "tasks.status_changed") {
        if (event.details.to === "Completed") return "Task completed";
        if (event.details.to === "In progress") return event.details.startRecorded ? "Task started" : "Task resumed";
        if (event.details.to === "Blocked") return "Task blocked";
        if (event.details.to === "Pending") return event.details.from === "Blocked" ? "Task unblocked" : "Task reopened";
    }
    return actionLabels[event.action] ?? event.action;
}

function auditUrl(filters: URLSearchParams, before?: string) {
    const query = new URLSearchParams(filters);
    query.delete("before");
    if (before) query.set("before", before);
    return query.size ? `/audit-log?${query}` : "/audit-log";
}

function AuditTable({ items }: { items: AuditEvent[] }) {
    if (!items.length) {
        return <p className="px-3 py-5 text-center text-sm text-slate-600">No audit events match these filters.</p>;
    }

    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
                <caption className="sr-only">Workspace audit events</caption>
                <thead className="bg-slate-50 text-slate-700">
                    <tr>
                        {["Time (Dhaka)", "Event", "Actor", "Target", "Outcome", "Details"].map(label => (
                            <th key={label} scope="col" className="px-4 py-2 font-semibold">{label}</th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {items.map(event => {
                        const outcome = outcomes[event.outcome];
                        const actor = event.actorEmail ?? event.actorService ?? "Anonymous";
                        return (
                            <tr key={event.id} className="align-top">
                                <td className="min-w-40 px-4 py-2 text-slate-700">
                                    <time dateTime={event.occurredAt} title={event.occurredAt}>
                                        {dhakaTime.format(new Date(event.occurredAt))}
                                    </time>
                                </td>
                                <td className="min-w-36 px-4 py-2 font-medium">{eventLabel(event)}</td>
                                <td className="min-w-36 max-w-60 px-4 py-2 [overflow-wrap:anywhere]">
                                    <p>{actor}</p>
                                    {event.actorRole && <p className="mt-1 text-xs capitalize text-slate-500">{event.actorRole}</p>}
                                </td>
                                <td className="min-w-28 max-w-60 px-4 py-2 [overflow-wrap:anywhere]">
                                    <p>{readable(event.targetType)}</p>
                                    {event.targetId && <p className="mt-1 text-xs text-slate-600">{event.targetId}</p>}
                                </td>
                                <td className="px-4 py-2">
                                    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ${outcome.color}`}>
                                        {outcome.label}
                                    </span>
                                </td>
                                <td className="min-w-48 px-4 py-2">
                                    <details>
                                        <summary className="cursor-pointer font-medium underline decoration-amber-400 underline-offset-4">
                                            Event #{event.id}
                                        </summary>
                                        <dl className="mt-2 space-y-1.5 text-xs [overflow-wrap:anywhere]">
                                            <div>
                                                <dt className="font-medium text-slate-700">Request ID</dt>
                                                <dd className="font-mono text-slate-600">
                                                    <Link
                                                        href={auditUrl(new URLSearchParams({ requestId: event.requestId }))}
                                                        prefetch={false}
                                                        className="underline underline-offset-4"
                                                        title="Filter events by this request ID"
                                                    >
                                                        {event.requestId}
                                                    </Link>
                                                </dd>
                                            </div>
                                            {event.actorId && (
                                                <div>
                                                    <dt className="font-medium text-slate-700">Actor ID</dt>
                                                    <dd className="font-mono text-slate-600">{event.actorId}</dd>
                                                </div>
                                            )}
                                            {Object.entries(event.details).map(([key, value]) => (
                                                <div key={key}>
                                                    <dt className="font-medium text-slate-700">{readable(key)}</dt>
                                                    <dd className="text-slate-600">
                                                        {typeof value === "boolean" ? (value ? "Yes" : "No") : value ?? "\u2014"}
                                                    </dd>
                                                </div>
                                            ))}
                                        </dl>
                                    </details>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

async function AuditLogContent({ searchParams }: Pick<PageProps<"/audit-log">, "searchParams">) {
    const params = await searchParams;
    const filters = new URLSearchParams();
    for (const key of ["category", "outcome", "actor", "requestId", "from", "to", "before"]) {
        const value = params[key];
        if (typeof value === "string" && value.trim()) filters.set(key, value.trim());
    }
    const from = filters.get("from");
    const to = filters.get("to");
    const invalidDates = Boolean(from && to && from > to);
    if (invalidDates) await requireAdmin();
    const { items, nextBefore } = invalidDates
        ? { items: [], nextBefore: null }
        : await getAuditEvents(filters);

    return (
        <>
            <form key={auditUrl(filters)} action="/audit-log" method="get" className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <div className="grid grid-cols-2 gap-2 @min-[36rem]:grid-cols-3 @min-[60rem]:grid-cols-6">
                    <label className="text-sm font-medium">
                        Category
                        <select name="category" defaultValue={filters.get("category") ?? ""} className={fieldClass}>
                            <option value="">All categories</option>
                            {Object.entries(categories).map(([value, label]) => (
                                <option key={value} value={value}>{label}</option>
                            ))}
                        </select>
                    </label>
                    <label className="text-sm font-medium">
                        Outcome
                        <select name="outcome" defaultValue={filters.get("outcome") ?? ""} className={fieldClass}>
                            <option value="">All outcomes</option>
                            {Object.entries(outcomes).map(([value, { label }]) => (
                                <option key={value} value={value}>{label}</option>
                            ))}
                        </select>
                    </label>
                    <label className="text-sm font-medium">
                        Actor email
                        <input name="actor" type="email" maxLength={254} defaultValue={filters.get("actor") ?? ""} className={fieldClass} />
                    </label>
                    <label className="text-sm font-medium">
                        Request ID
                        <input name="requestId" pattern="[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}" maxLength={36} defaultValue={filters.get("requestId") ?? ""} className={fieldClass} />
                    </label>
                    <label className="text-sm font-medium">
                        From date
                        <input name="from" type="date" min="1001-01-01" max="9998-12-31" defaultValue={filters.get("from") ?? ""} className={fieldClass} />
                    </label>
                    <label className="text-sm font-medium">
                        To date
                        <input name="to" type="date" min="1001-01-01" max="9998-12-31" defaultValue={filters.get("to") ?? ""} className={fieldClass} />
                    </label>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                    <button type="submit" className="rounded-lg bg-brand px-4 py-2 font-semibold text-brand-ink hover:bg-amber-400">
                        Filter events
                    </button>
                    <Link href="/audit-log" prefetch={false} className="text-slate-600 underline underline-offset-4">
                        Clear filters
                    </Link>
                    <span className="text-xs text-slate-500">Dates use Dhaka time.</span>
                </div>
            </form>
            {invalidDates ? (
                <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Choose a From date on or before the To date.</p>
            ) : (
                <section aria-label="Audit events" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                    <AuditTable items={items} />
                    {(filters.has("before") || nextBefore) && (
                        <nav aria-label="Audit log pages" className="flex flex-wrap gap-3 border-t border-slate-200 px-4 py-2 text-sm">
                            {filters.has("before") && <Link prefetch={false} href={auditUrl(filters)} className="font-medium underline underline-offset-4">Newest events</Link>}
                            {nextBefore && <Link prefetch={false} href={auditUrl(filters, nextBefore)} className="font-medium underline underline-offset-4">Older events</Link>}
                        </nav>
                    )}
                </section>
            )}
        </>
    );
}

export default function AuditLogPage({ searchParams }: PageProps<"/audit-log">) {
    return (
        <div className="space-y-3">
            <header>
                <h1 className="text-2xl font-bold">Audit Log</h1>
                <p className="mt-2 text-sm text-slate-600">Review sign-ins, access changes, and workspace activity.</p>
            </header>
            <Suspense fallback={<p role="status" className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-600">{"Loading audit events\u2026"}</p>}>
                <AuditLogContent searchParams={searchParams} />
            </Suspense>
        </div>
    );
}
