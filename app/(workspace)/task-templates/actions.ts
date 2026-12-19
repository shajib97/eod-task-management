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

export async function previewTemplateImport(formData: FormData) {
    try {
        const items = await mutate<{ name: string; status: "new" | "existing" | "duplicate" }[]>("/templates/import/preview", formData);
        return { success: true as const, items };
    } catch (error) {
        if (error instanceof WorkspaceRequestError) return { success: false as const, message: error.message };
        throw error;
    }
}

export async function importTaskTemplates(formData: FormData) {
    try {
        const result = await mutate<{ imported: number; skipped: number }>("/templates/import", formData);
        revalidatePath("/task-templates");
        revalidatePath("/audit-log");
        return { success: true, message: `Imported ${result.imported} templates, skipped ${result.skipped} duplicates.` };
    } catch (error) {
        if (error instanceof WorkspaceRequestError) return { success: false, message: error.message };
        throw error;
    }
}

export async function reorderTaskTemplates(formData: FormData) {
    try {
        const result = await mutate<{ success: boolean; message: string }>("/templates/reorder", formData);
        revalidatePath("/task-templates");
        revalidatePath("/audit-log");
        return result;
    } catch (error) {
        if (error instanceof WorkspaceRequestError) {
            revalidatePath("/task-templates");
            return { success: false, message: error.message };
        }
        throw error;
    }
}

export async function saveChecklistHoliday(formData: FormData) {
    await mutate<void>("/templates/holidays", formData);
    revalidatePath("/task-templates");
}

export async function removeChecklistHoliday(formData: FormData) {
    await mutate<void>("/templates/holidays/remove", formData);
    revalidatePath("/task-templates");
}
