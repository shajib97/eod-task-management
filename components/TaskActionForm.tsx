"use client";

import type { ReactNode } from "react";
import toast from "react-hot-toast";

export default function TaskActionForm({ action, children, className }: {
    action: (data: FormData) => Promise<{ success: boolean; message: string }>;
    children: ReactNode;
    className?: string;
}) {
    async function submit(data: FormData) {
        try {
            const result = await action(data);
            if (result.success) toast.success(result.message);
            else toast.error(result.message);
        } catch {
            toast.error("The task change could not be saved. Try again.");
        }
    }

    return <form action={submit} className={className}>{children}</form>;
}
