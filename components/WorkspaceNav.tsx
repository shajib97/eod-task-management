"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { workspaceNavCookie } from "../lib/workspace-nav";

interface WorkspaceNavProps {
    role: "admin" | "operator";
    initialCollapsed: boolean;
    children: ReactNode;
}

const links = [
    { href: "/dashboard", label: "Dashboard", adminOnly: false },
    { href: "/shift-tasks", label: "Shift Tasks", adminOnly: false },
    { href: "/handovers", label: "Handovers", adminOnly: false },
    { href: "/reports", label: "Reports", adminOnly: false },
    { href: "/task-history", label: "Task History", adminOnly: false },
    { href: "/audit-log", label: "Audit Log", adminOnly: true },
    { href: "/settings", label: "Settings", adminOnly: true },
];

function NavigationIcon({ href }: { href: string }) {
    let path: string;

    switch (href) {
        case "/dashboard":
            path =
                "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z";
            break;

        case "/shift-tasks":
            path =
                "M9 6h12 M9 12h12 M9 18h12 M3 6h1 M3 12h1 M3 18h1";
            break;

        case "/handovers":
            path =
                "M4 7h16 M16 3l4 4-4 4 M20 17H4 M8 13l-4 4 4 4";
            break;

        case "/reports":
            path =
                "M6 3h9l4 4v14H6z M14 3v5h5 M10 12h5 M10 16h5";
            break;

        case "/audit-log":
            path = "M9 12l2 2 4-4 M12 22s7-3.6 7-10V5l-7-3-7 3v7c0 6.4 7 10 7 10z";
            break;

        case "/task-history":
            path =
                "M3 11a9 9 0 1 1 2.6 7.4 M3 4v7h7 M12 7v5l3 2";
            break;

        default:
            path =
                "M4 7h16 M4 17h16 M8 4v6 M16 14v6";
    }

    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.7}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-5 w-5 shrink-0"
        >
            <path d={path} />
        </svg>
    );
}

export default function WorkspaceNav({
    role,
    initialCollapsed,
    children,
}: WorkspaceNavProps) {
    const pathname = usePathname();
    const [mobileOpen, setMobileOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(initialCollapsed);
    const toggleLabel = collapsed ? "Expand navigation" : "Collapse navigation";

    function toggleCollapsed() {
        const nextCollapsed = !collapsed;
        setCollapsed(nextCollapsed);
        const secure = location.protocol === "https:" ? "; Secure" : "";
        document.cookie = `${workspaceNavCookie}=${nextCollapsed ? "collapsed" : "expanded"}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
    }

    const visibleLinks = links.filter(
        (link) => !link.adminOnly || role === "admin",
    );

    return (
        <div className="workspace-layout" data-nav-collapsed={collapsed}>
            <a
                href="#workspace-content"
                className="sr-only z-50 rounded-lg bg-brand px-4 py-3 font-semibold text-brand-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
            >
                Skip to content
            </a>

            <aside className="workspace-nav border-b border-slate-800 bg-slate-900 text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:min-w-0 lg:flex-col lg:self-start lg:overflow-x-hidden lg:overflow-y-auto lg:border-b-0 lg:border-r lg:[scrollbar-width:thin]">
                <div className="workspace-nav-brand flex items-center justify-between gap-2 px-3 py-2 lg:border-b lg:border-slate-800 lg:px-4 lg:py-3">
                    <Link
                        href="/dashboard"
                        aria-label="EOD Workspace dashboard"
                        onClick={() => setMobileOpen(false)}
                        className="flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand text-sm font-extrabold text-brand-ink">
                            EOD
                        </span>

                        <span className="workspace-nav-label whitespace-nowrap">
                            <span className="block text-base font-bold">
                                EOD Workspace
                            </span>

                            <span className="mt-1 block text-xs text-slate-400">
                                Task Management
                            </span>
                        </span>
                    </Link>

                    <button
                        type="button"
                        aria-expanded={mobileOpen}
                        aria-controls="workspace-navigation"
                        onClick={() => setMobileOpen(open => !open)}
                        className="rounded-lg border border-slate-600 px-3 py-2 text-sm font-medium hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 lg:hidden"
                    >
                        {mobileOpen ? "Close" : "Menu"}
                    </button>
                </div>

                <nav
                    id="workspace-navigation"
                    aria-label="Workspace"
                    className={`${mobileOpen ? "block" : "hidden"
                        } px-3 pb-3 lg:block lg:flex-1 lg:py-3`}
                >
                    <div className="workspace-nav-tools mb-1 hidden items-center justify-between gap-2 px-1 lg:flex">
                        <p className="workspace-nav-label px-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Workspace
                        </p>
                        <button
                            type="button"
                            aria-label={toggleLabel}
                            aria-expanded={!collapsed}
                            aria-controls="workspace-navigation"
                            title={toggleLabel}
                            onClick={toggleCollapsed}
                            className="grid size-10 shrink-0 place-items-center rounded-lg text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                        >
                            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className="size-5">
                                <rect x="3" y="4" width="18" height="16" rx="2" />
                                <path d="M9 4v16" />
                                <path d={collapsed ? "m13 9 3 3-3 3" : "m16 9-3 3 3 3"} />
                            </svg>
                        </button>
                    </div>

                    <ul className="space-y-1">
                        {visibleLinks.map((link) => {
                            const isActive =
                                pathname === link.href ||
                                pathname.startsWith(`${link.href}/`) ||
                                (link.href === "/settings" &&
                                    (
                                        pathname === "/users" ||
                                        pathname.startsWith("/users/") ||
                                        pathname === "/task-templates" ||
                                        pathname.startsWith("/task-templates/")
                                    ));

                            return (
                                <li key={link.href}>
                                    <Link
                                        href={link.href}
                                        prefetch={link.href === "/audit-log" ? false : undefined}
                                        onClick={() => setMobileOpen(false)}
                                        aria-label={link.label}
                                        title={collapsed ? link.label : undefined}
                                        aria-current={
                                            isActive ? "page" : undefined
                                        }
                                        className={`workspace-nav-link flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${isActive
                                                ? "bg-brand text-slate-950 shadow-sm"
                                                : "text-slate-300 hover:bg-slate-800 hover:text-white"
                                            }`}
                                    >
                                        <NavigationIcon href={link.href} />
                                        <span className="workspace-nav-label whitespace-nowrap">{link.label}</span>
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </nav>

                <div className="workspace-nav-label hidden border-t border-slate-800 px-4 py-3 lg:block">
                    <p className="text-xs font-semibold text-slate-300">
                        Eastern Bank PLC
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                        ICT Division · EOD Operations
                    </p>
                </div>
            </aside>
            <div className="min-w-0">{children}</div>
        </div>
    );
}
