"use client";

import { useRef, useState, type ReactNode } from "react";
import { sendSelectedShiftReport } from "../app/(workspace)/reports/actions";
import type { ReportFormat, ShiftKey } from "../lib/workspace-api";
import SendReportButton from "./SendReportButton";

const secondaryButton = "inline-flex min-h-9 items-center rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-amber-500";

export default function ReportFileControls({
    shift, revision, initialFormat, canSend, excelPreview,
}: {
    shift: ShiftKey;
    revision: string;
    initialFormat: ReportFormat;
    canSend: boolean;
    excelPreview: ReactNode;
}) {
    const [format, setFormat] = useState<ReportFormat>(initialFormat);
    const preview = useRef<HTMLDialogElement>(null);
    const formatLabel = format === "pdf" ? "PDF" : "Excel";
    const query = new URLSearchParams({ date: shift.date, shift: shift.name, revision, format });
    const fileUrl = `/api/reports/file?${query}`;

    return (
        <>
            <form action={canSend ? sendSelectedShiftReport : undefined} className="mt-3 space-y-2">
                <input type="hidden" name="date" value={shift.date} />
                <input type="hidden" name="shift" value={shift.name} />
                <input type="hidden" name="revision" value={revision} />
                <label className="block text-sm font-semibold">
                    Report format
                    <select
                        name="format"
                        value={format}
                        onChange={event => setFormat(event.target.value === "xlsx" ? "xlsx" : "pdf")}
                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
                    >
                        <option value="pdf">PDF (.pdf)</option>
                        <option value="xlsx">Excel (.xlsx)</option>
                    </select>
                </label>
                <div className="flex flex-wrap gap-2">
                    {format === "pdf" ? (
                        <a href={`${fileUrl}&view=inline`} target="_blank" rel="noopener" className={secondaryButton}>
                            Preview PDF <span className="sr-only">(opens in a new tab)</span>
                        </a>
                    ) : (
                        <button type="button" onClick={() => preview.current?.showModal()} className={secondaryButton}>
                            Preview Excel
                        </button>
                    )}
                    <a href={fileUrl} download className={secondaryButton}>{`Download ${formatLabel}`}</a>
                </div>
                {canSend && <SendReportButton formatLabel={formatLabel} />}
            </form>
            {format === "xlsx" && (
                <dialog
                    ref={preview}
                    aria-labelledby="excel-preview-title"
                    className="m-auto max-h-[85dvh] w-[min(70rem,calc(100%-1.5rem))] max-w-none overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 text-slate-900 shadow-xl backdrop:bg-black/50 sm:p-4"
                >
                    <div className="mb-3 flex items-center justify-between gap-2">
                        <h3 id="excel-preview-title" className="text-lg font-semibold">Excel preview</h3>
                        <form method="dialog">
                            <button type="submit" autoFocus className={secondaryButton}>Close preview</button>
                        </form>
                    </div>
                    {excelPreview}
                </dialog>
            )}
        </>
    );
}
