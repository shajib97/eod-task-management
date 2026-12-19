"use server";

import { revalidatePath } from "next/cache";
import { mutate } from "../../../lib/backend";

export async function acknowledgeHandover(formData: FormData) {
    const result = await mutate<{ success: boolean; message: string }>("/handovers/acknowledge", formData);
    revalidatePath("/handovers");
    revalidatePath("/shift-tasks");
    revalidatePath("/dashboard");
    if (result.success) {
        revalidatePath("/reports");
        revalidatePath("/audit-log");
    }
    return result;
}
