"use client";

import { useEffect, useRef } from "react";
import { checkWorkspaceSession, renewWorkspaceSession } from "../app/(workspace)/actions";

const activityEvents = ["pointerdown", "pointermove", "keydown", "wheel", "touchmove"] as const;
const heartbeatMs = 30_000;
const idleTimeoutMs = 15 * 60_000;

export default function SessionIdleGuard({ remainingMs }: { remainingMs: number }) {
    // Routine workspace refreshes must not reset the browser's event tracking.
    const initialRemaining = useRef(remainingMs);

    useEffect(() => {
        let deadline = performance.now() + (initialRemaining.current ?? idleTimeoutMs);
        let lastActivity = -Infinity;
        let reportedActivity = -Infinity;
        let lastAttempt = -Infinity;
        let expiryTimer: number;
        let running = false;
        let disposed = false;

        function scheduleExpiry() {
            window.clearTimeout(expiryTimer);
            expiryTimer = window.setTimeout(() => void updateSession(true), Math.max(250, deadline - performance.now()));
        }

        async function updateSession(checkOnly = false) {
            if (disposed || running) return;

            const activity = lastActivity;
            const ageMs = Math.floor(performance.now() - activity);
            const hasActivity = !checkOnly && activity > reportedActivity && ageMs < idleTimeoutMs;
            if (!hasActivity && !checkOnly) return;

            running = true;
            lastAttempt = performance.now();
            try {
                const session = hasActivity
                    ? await renewWorkspaceSession(ageMs)
                    : await checkWorkspaceSession();
                if (hasActivity) reportedActivity = activity;
                deadline = performance.now() + (session.remainingMs ?? idleTimeoutMs);
            } catch {
                if (!disposed && performance.now() >= deadline) {
                    disposed = true;
                    window.location.replace("/");
                    return;
                }
            } finally {
                running = false;
                if (!disposed) {
                    scheduleExpiry();
                    if (checkOnly && deadline - performance.now() <= heartbeatMs) void updateSession();
                }
            }
        }

        function recordInteraction(event: Event) {
            if (!event.isTrusted || document.hidden) return;
            lastActivity = performance.now();
            if (deadline - lastActivity <= heartbeatMs && lastActivity - lastAttempt >= 1_000) {
                void updateSession();
            }
        }

        function onVisibilityChange() {
            // Check the server on resume. Visibility alone is not user activity.
            void updateSession(!document.hidden);
        }

        for (const event of activityEvents) {
            window.addEventListener(event, recordInteraction, { passive: true });
        }
        document.addEventListener("visibilitychange", onVisibilityChange);

        const heartbeat = window.setInterval(() => void updateSession(), heartbeatMs);
        scheduleExpiry();

        return () => {
            disposed = true;
            window.clearInterval(heartbeat);
            window.clearTimeout(expiryTimer);
            document.removeEventListener("visibilitychange", onVisibilityChange);
            for (const event of activityEvents) window.removeEventListener(event, recordInteraction);
        };
    }, []);

    return null;
}
