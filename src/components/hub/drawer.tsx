"use client";

import { createContext, use, useEffect, useState } from "react";
import { MenuIcon, XIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Below lg the sidebar is a drawer: the top bar's menu button slides it in
// over the page, and a link in it, the backdrop, ✕ or Esc puts it away.
// From lg up it's the plain sidebar and none of this applies.
// The shell renders the sidebar's contents on the server and hands them in

const DrawerContext = createContext<{ open: boolean; setOpen: (open: boolean) => void } | null>(null);

function useDrawer() {
    const d = use(DrawerContext);
    if (!d) throw new Error("useDrawer outside <DrawerProvider>");
    return d;
}

export function DrawerProvider({ children }: { children: React.ReactNode }) {
    const [open, setOpen] = useState(false);
    return <DrawerContext value={{ open, setOpen }}>{children}</DrawerContext>;
}

// ☰ in the top bar
export function MenuButton() {
    const { open, setOpen } = useDrawer();
    return (
        <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            aria-expanded={open}
            aria-controls="hub-sidebar"
            className="-ml-1.5 rounded-lg p-1.5 text-foreground/75 transition hover:bg-black/[0.05] hover:text-foreground"
        >
            <MenuIcon className="size-5" />
        </button>
    );
}

export function Sidebar({ children }: { children: React.ReactNode }) {
    const { open, setOpen } = useDrawer();

    // capture: runs before the page's own Esc handlers, which then see it handled
    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "Escape" || e.defaultPrevented) return;
            e.preventDefault();
            setOpen(false);
        };
        window.addEventListener("keydown", onKey, true);
        return () => window.removeEventListener("keydown", onKey, true);
    }, [open, setOpen]);

    return (
        <>
            <div
                aria-hidden
                onClick={() => setOpen(false)}
                className={cn("fixed inset-0 z-40 bg-black/20 transition-opacity duration-300 lg:hidden", open ? "opacity-100" : "pointer-events-none opacity-0")}
            />
            <aside
                id="hub-sidebar"
                // a link was followed: the drawer has done its job
                onClick={(e) => e.target instanceof Element && e.target.closest("a") && setOpen(false)}
                className={cn(
                    // below lg: fixed over the page, slid out of view (and out of the tab order) while closed.
                    // lg up: in the page's row, always there
                    "fixed inset-y-0 left-0 z-50 flex h-(--hub-viewport-height) w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-3 py-4 transition-[translate,visibility] duration-300 ease-out",
                    "lg:sticky lg:top-0 lg:z-auto lg:translate-x-0",
                    open ? "translate-x-0 shadow-2xl lg:shadow-none" : "-translate-x-full max-lg:invisible",
                )}
            >
                <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close menu"
                    className="absolute top-3.5 right-3 rounded-lg p-1.5 text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground lg:hidden"
                >
                    <XIcon className="size-4" />
                </button>
                {children}
            </aside>
        </>
    );
}
