export default function TaskTiming({ startedAtDhaka, completedAtDhaka }: {
    startedAtDhaka?: string | null;
    completedAtDhaka?: string | null;
}) {
    if (!startedAtDhaka && !completedAtDhaka) return "—";
    return (
        <div className="space-y-1 text-xs text-slate-600">
            {startedAtDhaka && <p><span className="font-medium">Started</span> {startedAtDhaka}</p>}
            {completedAtDhaka && <p><span className="font-medium">Completed</span> {completedAtDhaka}</p>}
        </div>
    );
}
