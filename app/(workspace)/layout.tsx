import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import EblLogo from "../../components/EblLogo";
import WorkspaceNav from "../../components/WorkspaceNav";
import SessionIdleGuard from "../../components/SessionIdleGuard";
import ShiftSync from "../../components/ShiftSync";
import { requireOperator } from "../../lib/permissions";
import SignOutButton from "../../components/SignOutButton";
import { WorkspaceThemeProvider, WorkspaceThemeToggle } from "../../components/WorkspaceTheme";
import { workspaceThemeCookie } from "../../lib/workspace-theme";
import { workspaceNavCookie } from "../../lib/workspace-nav";

async function ProtectedWorkspace({
    children,
}: {
    children: ReactNode;
}) {
    const [access, preferences] = await Promise.all([requireOperator(), cookies()]);
    const initialTheme = preferences.get(workspaceThemeCookie)?.value === "dark" ? "dark" : "light";
    const initialCollapsed = preferences.get(workspaceNavCookie)?.value === "collapsed";

    return (
        <WorkspaceThemeProvider initialTheme={initialTheme}>
            <SessionIdleGuard remainingMs={access.remainingMs} />
            <WorkspaceNav role={access.role} initialCollapsed={initialCollapsed}>
                <header className="workspace-header border-b border-amber-300 bg-brand">
                    <div className="mx-auto flex max-w-screen-2xl flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3 py-2 sm:px-4 lg:px-5">
                        <div>
                            <p className="text-sm font-semibold">
                                Bank ICT Operations
                            </p>

                            <p className="text-xs text-slate-700">
                                EOD Team Workspace
                            </p>
                        </div>

                        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
                            <div className="text-right">
                                <p className="text-sm font-semibold sm:text-base">
                                    {access.user.name}
                                </p>

                                <p className="text-xs sm:text-sm">
                                    {access.role === "admin"
                                        ? "Admin"
                                        : "EOD Operator"}
                                </p>
                            </div>

                            <div className="hidden w-36 rounded-lg bg-white px-2 py-1 md:block">
                                <EblLogo />
                            </div>

                            <WorkspaceThemeToggle />
                            <SignOutButton />
                        </div>
                    </div>
                </header>

                <main
                    id="workspace-content"
                    tabIndex={-1}
                    className="workspace-main @container mx-auto max-w-screen-2xl px-3 py-3 sm:px-4 lg:px-5 lg:py-4"
                >
                    <ShiftSync />
                    {children}
                </main>
            </WorkspaceNav>
        </WorkspaceThemeProvider>
    );
}

export default function WorkspaceLayout({
    children,
}: {
    children: ReactNode;
}) {
    return (
        <Suspense
            fallback={
                <div
                    role="status"
                    className="grid min-h-screen place-items-center bg-slate-100 text-slate-600"
                >
                    Checking access…
                </div>
            }
        >
            <ProtectedWorkspace>
                {children}
            </ProtectedWorkspace>
        </Suspense>
    );
}
