"use server";

import { mutate, requestBackend } from "../../lib/backend";

export async function syncWorkspace() {
    return mutate<{ success: boolean }>("/shifts/sync");
}

export async function checkWorkspaceSession() {
    return requestBackend<{ remainingMs: number }>("/session");
}

export async function renewWorkspaceSession(ageMs: number) {
    return requestBackend<{ remainingMs: number }>("/session/activity", { ageMs });
}
