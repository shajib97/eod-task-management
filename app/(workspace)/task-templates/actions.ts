"use server";

import { revalidatePath } from "next/cache";
import { mutate, WorkspaceRequestError } from "../../../lib/backend";

async function saveTemplateSchedule(path: string, formData: FormData, message: string) {
    try {
        await mutate<void>(path, formData);
    } catch (error) {
        if (error instanceof WorkspaceRequestError) return { success: false, message: error.message };
        throw error;
    }
    revalidatePath("/task-templates");
    return { success: true, message };
}

export async function addTaskTemplate(formData: FormData) {
    return saveTemplateSchedule("/templates", formData, "Task template saved.");
}

export async function updateTemplateStatus(formData: FormData) {
    await mutate<void>("/templates/status", formData);
    revalidatePath("/task-templates");
}

export async function renameTaskTemplate(formData: FormData) {
    await mutate<void>("/templates/name", formData);
    revalidatePath("/task-templates");
}

export async function updateTemplateSchedule(formData: FormData) {
    return saveTemplateSchedule("/templates/schedule", formData, "Schedule saved for future checklists.");
}

export async function saveChecklistHoliday(formData: FormData) {
    await mutate<void>("/templates/holidays", formData);
    revalidatePath("/task-templates");
}

export async function removeChecklistHoliday(formData: FormData) {
    await mutate<void>("/templates/holidays/remove", formData);
    revalidatePath("/task-templates");
}
