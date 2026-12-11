"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { mutate } from "../../../lib/backend";

export async function addTask(formData: FormData) {
    const result = await mutate<{ status: "invalid" } | undefined>("/tasks", formData);
    if (result?.status === "invalid") redirect("/shift-tasks?task=invalid");
    revalidatePath("/shift-tasks");
    revalidatePath("/dashboard");
    redirect("/shift-tasks");
}

export async function updateTaskStatus(formData: FormData) {
    await mutate<void>("/tasks/status", formData);
    revalidateTaskChanges();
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
}

export async function updateTaskNotes(formData: FormData) {
    const result = await mutate<{ success: boolean; message: string }>("/tasks/notes", formData);
    if (!result.success) return result;
    revalidatePath("/shift-tasks");
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    return result;
}
