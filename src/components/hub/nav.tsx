"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { FolderKanbanIcon, HouseIcon, UsersIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// add pages here as they get built. `also`: other paths that count as this page,
// like a profile (/hub/members/[id]) counting as People
const hubNav = [
    { href: "/hub", label: "Hub", icon: HouseIcon },
    { href: "/hub/projects", label: "Projects", icon: FolderKanbanIcon },
    { href: "/hub/people", label: "People", icon: UsersIcon, also: ["/hub/members"] },
];

type Props = { className?: string };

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

function NavLinks({ className, path }: Props & { path: string }) {
    // the sidebar (and the drawer below lg; components/hub/drawer.tsx)
    return (
        <nav className={cn("flex flex-col gap-0.5", className)}>
            {hubNav.map((i) => {
                // Hub only on /hub itself; every other page is under it
                const active = i.href === "/hub"
                    ? path === "/hub"
                    : [i.href, ...(i.also ?? [])].some((p) => path.startsWith(p));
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
