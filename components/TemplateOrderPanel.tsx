"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import type { ShiftKey, TaskTemplate } from "../lib/workspace-api";
import { reorderTaskTemplates } from "../app/(workspace)/task-templates/actions";

type OrderItem = Pick<TaskTemplate, "id" | "name" | "shift_name" | "scheduleMode" | "is_active">;
type Draft = { original: number[]; ordered: number[] };
const fieldClass = "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm";

export default function TemplateOrderPanel({ templates }: { templates: OrderItem[] }) {
    const [shift, setShift] = useState<ShiftKey["name"]>("morning");
    const [checklist, setChecklist] = useState<"regular" | "holiday">("regular");
    const [draft, setDraft] = useState<Draft | null>(null);
    const [draggedId, setDraggedId] = useState<number | null>(null);
    const [busy, setBusy] = useState(false);
    const items = templates.filter(template => template.shift_name === shift
        && (template.scheduleMode === "holidays") === (checklist === "holiday"));
    const currentIds = items.map(item => item.id);
    const original = draft?.original ?? currentIds;
    const ordered = draft?.ordered ?? currentIds;
    const changed = ordered.some((id, index) => id !== original[index]);
    const stale = Boolean(draft && (original.length !== currentIds.length || original.some((id, index) => id !== currentIds[index])));
    const itemById = new Map(items.map(item => [item.id, item]));

    function move(id: number, targetId: number) {
        if (stale || busy || id === targetId) return;
        const from = ordered.indexOf(id);
        const to = ordered.indexOf(targetId);
        if (from < 0 || to < 0) return;
        const next = [...ordered];
        next.splice(from, 1);
        next.splice(to, 0, id);
        setDraft({ original: [...original], ordered: next });
    }

    async function save() {
        if (!changed || stale || busy) return;
        setBusy(true);
        const fields = new FormData();
        fields.set("shift", shift);
        fields.set("checklist", checklist);
        fields.set("originalOrder", JSON.stringify(original));
        fields.set("orderedIds", JSON.stringify(ordered));
        try {
            const result = await reorderTaskTemplates(fields);
            if (result.success) {
                toast.success(result.message);
                setDraft(null);
            } else toast.error(result.message);
        } catch {
            toast.error("Could not save the checklist order. Try again.");
        } finally {
            setBusy(false);
        }
    }

    return (
        <details className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <summary className="cursor-pointer text-lg font-semibold">Reorder checklist</summary>
            <div className="mt-2 grid grid-cols-2 gap-2">
                <label className="text-xs font-medium">
                    Shift
                    <select value={shift} disabled={busy} onChange={event => { setShift(event.target.value as ShiftKey["name"]); setDraft(null); }} className={fieldClass}>
                        <option value="morning">Morning</option>
                        <option value="evening">Evening</option>
                        <option value="night">Night</option>
                    </select>
                </label>
                <label className="text-xs font-medium">
                    Checklist
                    <select value={checklist} disabled={busy} onChange={event => { setChecklist(event.target.value as "regular" | "holiday"); setDraft(null); }} className={fieldClass}>
                        <option value="regular">Regular</option>
                        <option value="holiday">Holiday</option>
                    </select>
                </label>
            </div>
            <p className="mt-2 text-xs text-slate-600">Drag tasks into order or use the arrow buttons. Applies to future checklists.</p>
            {stale && (
                <p role="alert" className="mt-2 rounded bg-amber-50 p-2 text-xs text-amber-800">The checklist changed. Reset your draft to review the latest order.</p>
            )}
            <ol aria-label="Template order" className="mt-2 max-h-80 space-y-1 overflow-y-auto">
                {(stale ? currentIds : ordered).map((id, index, ids) => {
                    const item = itemById.get(id);
                    if (!item) return null;
                    return (
                        <li key={id} draggable={!stale && !busy}
                            onDragStart={event => { setDraggedId(id); event.dataTransfer.setData("text/plain", String(id)); event.dataTransfer.effectAllowed = "move"; }}
                            onDragEnd={() => setDraggedId(null)}
                            onDragOver={event => { if (draggedId !== null) event.preventDefault(); }}
                            onDrop={event => { event.preventDefault(); if (draggedId !== null) move(draggedId, id); setDraggedId(null); }}
                            className={`flex cursor-grab items-center gap-2 rounded-lg border border-slate-200 p-2 active:cursor-grabbing ${draggedId === id ? "opacity-50" : ""}`}>
                            <span aria-hidden="true" className="text-slate-500">☰</span>
                            <p className="min-w-0 flex-1 text-xs [overflow-wrap:anywhere]">
                                <span className="font-medium">{index + 1}. {item.name}</span>
                                {!item.is_active && <span className="block text-slate-500">Inactive</span>}
                            </p>
                            <div className="flex shrink-0 gap-1">
                                <button type="button" disabled={busy || stale || index === 0} aria-label={`Move ${item.name} up`}
                                    onClick={() => move(id, ids[index - 1])} className="btn btn-xs btn-ghost">↑</button>
                                <button type="button" disabled={busy || stale || index === ids.length - 1} aria-label={`Move ${item.name} down`}
                                    onClick={() => move(id, ids[index + 1])} className="btn btn-xs btn-ghost">↓</button>
                            </div>
                        </li>
                    );
                })}
            </ol>
            {items.length === 0 && <p className="mt-2 text-xs text-slate-500">No templates in this checklist.</p>}
            <div className="mt-3 flex gap-2">
                <button type="button" disabled={busy || !changed || stale} onClick={save} className="btn btn-sm bg-brand text-brand-ink">
                    {busy ? "Saving…" : "Save order"}
                </button>
                <button type="button" disabled={busy || !draft} onClick={() => setDraft(null)} className="btn btn-sm btn-ghost">Reset draft</button>
            </div>
        </details>
    );
}
