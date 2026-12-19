"use server";

import { revalidatePath } from "next/cache";
import { mutate, WorkspaceRequestError } from "../../../lib/backend";

export async function addTask(formData: FormData) {
    const result = await mutate<{ status: "invalid" } | undefined>("/tasks", formData);
    if (result?.status === "invalid") {
        return { success: false, message: "Task name must contain 1–120 characters." };
    }
    revalidatePath("/shift-tasks");
    revalidatePath("/dashboard");
    return { success: true, message: "Task added to this shift." };
}

export async function updateTaskStatus(formData: FormData) {
    try {
        await mutate<void>("/tasks/status", formData);
    } catch (error) {
        if (!(error instanceof WorkspaceRequestError) ||
            (error.code !== "TASK_CHANGED" && error.code !== "TASK_REVISION_REQUIRED" && error.code !== "TASK_NOT_AVAILABLE")) throw error;
        revalidatePath("/shift-tasks");
        return { success: false, message: error.message };
    }
    revalidateTaskChanges();
    const status = formData.get("status");
    const message = status === "Completed" ? "Task completed."
        : status === "Pending" ? "Task reopened."
            : "Task started.";
    return { success: true, message };
}

export async function removeShiftTask(formData: FormData) {
    const result = await mutate<{ success: boolean; message: string }>("/tasks/remove", formData);
    if (result.success) revalidateTaskChanges();
    else revalidatePath("/shift-tasks");
    return result;
}

export async function updateTaskFollowUp(formData: FormData) {
    const result = await mutate<{ success: boolean; message: string }>("/tasks/follow-up", formData);
    if (result.success) revalidateTaskChanges();
    return result;
}

function revalidateTaskChanges() {
    revalidatePath("/shift-tasks");
    revalidatePath("/dashboard");
    revalidatePath("/handovers");
    revalidatePath("/reports");
    revalidatePath("/task-history");
    revalidatePath("/audit-log");
}

export async function generateShiftChecklist() {
    await mutate<void>("/tasks/checklist");
    revalidatePath("/shift-tasks");
    revalidatePath("/dashboard");
    return { success: true, message: "Shift checklist updated." };
}

export async function updateTaskNotes(formData: FormData) {
    const result = await mutate<{ success: boolean; message: string }>("/tasks/notes", formData);
    if (!result.success) return result;
    revalidatePath("/shift-tasks");
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    return result;
}
