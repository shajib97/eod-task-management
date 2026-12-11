import type { ShiftKey } from "../lib/workspace-api";
import { reviewShiftReport } from "../app/(workspace)/reports/actions";
import SubmitButton from "./SubmitButton";

export default function ReportDeliveryReview({ shift, attempts, recipients }: {
    shift: ShiftKey;
    attempts: number;
    recipients: string;
}) {
    return (
        <details className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <summary className="cursor-pointer text-sm font-semibold">Review uncertain delivery</summary>
            <form action={reviewShiftReport} className="mt-3 space-y-3 text-sm">
                <input type="hidden" name="date" value={shift.date} />
                <input type="hidden" name="shift" value={shift.name} />
                <input type="hidden" name="attempts" value={attempts} />
                <p className="[overflow-wrap:anywhere]">Original recipients · {recipients}</p>
                <label className="block space-y-1 font-medium">
                    <span>Verified outcome</span>
                    <select name="decision" required className="block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5">
                        <option value="">Select an outcome</option>
                        <option value="delivered">All recipients received the report</option>
                        <option value="retry">No recipients received it · allow retry</option>
                    </select>
                </label>
                <label className="flex gap-2">
                    <input type="checkbox" name="confirmed" value="yes" required className="checkbox checkbox-sm" />
                    <span>I checked the outcome for every original recipient.</span>
                </label>
                <SubmitButton label="Save review" pendingLabel="Saving…" className="btn-sm" />
            </form>
        </details>
    );
}
