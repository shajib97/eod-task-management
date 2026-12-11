"use server";

import { revalidatePath } from "next/cache";
import { mutate } from "../../../lib/backend";

export async function addTaskTemplate(formData: FormData) {
    await mutate<void>("/templates", formData);
    revalidatePath("/task-templates");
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
    await mutate<void>("/templates/schedule", formData);
    revalidatePath("/task-templates");
}

export async function saveChecklistHoliday(formData: FormData) {
    await mutate<void>("/templates/holidays", formData);
    revalidatePath("/task-templates");
}

export async function removeChecklistHoliday(formData: FormData) {
    await mutate<void>("/templates/holidays/remove", formData);
    revalidatePath("/task-templates");
}
