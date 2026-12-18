"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { FolderKanbanIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// add pages here as they get built
const hubNav = [{ href: "/hub/projects", label: "Projects", icon: FolderKanbanIcon }];

type Props = { compact?: boolean; className?: string };

// the current path isn't known while prerendering (e.g. /hub/projects/[projectId]),
// so the static shell shows the links unhighlighted and the highlight streams in
export function HubNav(props: Props) {
    return (
        <Suspense fallback={<NavLinks {...props} path="" />}>
            <CurrentNavLinks {...props} />
        </Suspense>
    );
}

function CurrentNavLinks(props: Props) {
    const path = usePathname();
    return <NavLinks {...props} path={path} />;
}

function NavLinks({ compact, className, path }: Props & { path: string }) {
    if (compact) {
        // phone top bar: small pills
        return (
            <nav className={cn("flex gap-1", className)}>
                {hubNav.map((i) => (
                    <Link
                        key={i.href}
                        href={i.href}
                        className={cn(
                            "rounded-full px-3 py-1 text-[14px] text-muted-foreground transition",
                            path.startsWith(i.href) && "bg-secondary font-medium text-foreground",
                        )}
                    >
                        {i.label}
                    </Link>
                ))}
            </nav>
        );
    }

    // desktop sidebar
    return (
        <nav className={cn("flex flex-col gap-0.5", className)}>
            {hubNav.map((i) => {
                const active = path.startsWith(i.href);
                return (
                    <Link
                        key={i.href}
                        href={i.href}
                        className={cn(
                            "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[14px] text-foreground/75 transition hover:bg-sidebar-accent hover:text-foreground",
                            active && "bg-white font-medium text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.04]",
                        )}
                    >
                        <i.icon className={cn("size-4 text-muted-foreground", active && "text-primary")} />
                        {i.label}
                    </Link>
                );
            })}
        </nav>
    );
}
