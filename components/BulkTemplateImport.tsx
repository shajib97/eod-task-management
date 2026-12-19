"use client";

import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import TemplateScheduleFields from "./TemplateScheduleFields";
import { importTaskTemplates, previewTemplateImport } from "../app/(workspace)/task-templates/actions";

type PreviewItem = { name: string; status: "new" | "existing" | "duplicate" };
const labels = { new: "New", existing: "Already exists", duplicate: "Repeated in list" };
const fieldClass = "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm";

export default function BulkTemplateImport() {
    const [names, setNames] = useState("");
    const [busy, setBusy] = useState(false);
    const [preview, setPreview] = useState<{ fields: FormData; items: PreviewItem[] } | null>(null);
    const newCount = preview?.items.filter(item => item.status === "new").length ?? 0;

    async function review(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy) return;
        const fields = new FormData(event.currentTarget);
        setBusy(true);
        setPreview(null);
        try {
            const result = await previewTemplateImport(fields);
            if (result.success) setPreview({ fields, items: result.items });
            else toast.error(result.message);
        } catch {
            toast.error("Could not preview these templates. Try again.");
        } finally {
            setBusy(false);
        }
    }

    async function save() {
        if (!preview || !newCount || busy) return;
        setBusy(true);
        try {
            const result = await importTaskTemplates(preview.fields);
            if (result.success) {
                toast.success(result.message);
                setNames("");
                setPreview(null);
            } else toast.error(result.message);
        } catch {
            toast.error("Could not import the templates. Try again.");
        } finally {
            setBusy(false);
        }
    }

    return (
        <details className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <summary className="cursor-pointer text-lg font-semibold">Bulk import templates</summary>
            <form onSubmit={review} onChange={() => setPreview(null)} className="mt-2 space-y-2">
                <fieldset disabled={busy} className="space-y-2">
                    <label className="block text-sm font-medium">
                        Shift
                        <select name="shift" defaultValue="morning" className={fieldClass}>
                            <option value="morning">Morning</option>
                            <option value="evening">Evening</option>
                            <option value="night">Night</option>
                        </select>
                    </label>
                    <label className="block text-sm font-medium">
                        Task names
                        <textarea name="names" value={names} onChange={event => setNames(event.target.value)}
                            rows={6} required placeholder={"One task per line\nCheck backup status\nReview monitoring alerts"}
                            className={`${fieldClass} resize-y`} />
                        <span className="mt-1 block text-xs font-normal text-slate-500">Up to 200 tasks, 120 characters per name.</span>
                    </label>
                    <TemplateScheduleFields />
                    <button type="submit" className="btn btn-sm w-full">{busy && !preview ? "Checking…" : "Preview import"}</button>
                </fieldset>
            </form>
            {preview && (
                <div className="mt-3 space-y-2 border-t border-slate-200 pt-3">
                    <p role="status" className="text-sm font-semibold">{newCount} new · {preview.items.length - newCount} duplicates</p>
                    <ol className="max-h-64 space-y-1 overflow-y-auto text-xs">
                        {preview.items.map((item, index) => (
                            <li key={index} className="flex items-start justify-between gap-2 rounded border border-slate-200 p-2">
                                <span className="min-w-0 [overflow-wrap:anywhere]">{item.name}</span>
                                <span className={`shrink-0 font-medium ${item.status === "new" ? "text-emerald-700" : "text-slate-500"}`}>
                                    {labels[item.status]}
                                </span>
                            </li>
                        ))}
                    </ol>
                    <button type="button" disabled={busy || !newCount} onClick={save} className="btn btn-sm w-full bg-brand text-brand-ink">
                        {busy ? "Importing…" : `Import ${newCount} new templates`}
                    </button>
                </div>
            )}
        </details>
    );
}
