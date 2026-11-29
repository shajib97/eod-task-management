"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { mutate } from "../../../lib/backend";

export async function addApprovedUser(formData: FormData) {
    await sendInvitation("/users", formData);
}

export async function resendInvitation(formData: FormData) {
    await sendInvitation("/users/invite", formData);
}

async function sendInvitation(path: "/users" | "/users/invite", formData: FormData) {
    const { invitation } = await mutate<{ invitation: string }>(path, formData);
    revalidatePath("/users");
    redirect(`/users?${new URLSearchParams({ invitation })}`);
}

export async function manageApprovedUser(formData: FormData) {
    await mutate<void>("/users/access", formData);
    revalidatePath("/users");
}
