"use client";

import { useFormStatus } from "react-dom";

export default function SendReportButton({ formatLabel }: { formatLabel: string }) {
    const { pending } = useFormStatus();

    return (
        <button
            type="submit"
            disabled={pending}
            className="btn bg-brand text-brand-ink disabled:cursor-wait disabled:opacity-60"
        >
            {pending ? "Sending report…" : `Send ${formatLabel} by email`}
        </button>
    );
}
