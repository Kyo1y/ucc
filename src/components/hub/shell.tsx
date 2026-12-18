import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { LogOutIcon } from "lucide-react";
import { auth, signOut } from "@/auth";
import { Avatar, Mark } from "@/components/brand";
import { Toaster } from "@/components/ui/sonner";
import { EscapeBlur } from "./escape-blur";
import { HubNav } from "./nav";

export function HubShell({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex min-h-dvh bg-background">
            {/* desktop sidebar */}
            <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-3 py-4 md:flex">
                <Link href="/hub" className="flex items-center gap-2 px-2 text-[15px] font-semibold tracking-tight">
                    <Mark /> UCC Hub
                </Link>
                {/* ⌘K search goes here later */}
                <HubNav className="mt-6" />
                <div className="mt-auto">
                    {/* auth() reads cookies, so it streams in after the static shell */}
                    <Suspense fallback={<UserSkeleton />}>
                        <UserCard />
                    </Suspense>
                </div>
            </aside>

            <div className="flex min-w-0 flex-1 flex-col">
                {/* phone top bar */}
                <header className="glass sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-black/[0.06] px-4 md:hidden">
                    <Link href="/hub" aria-label="UCC Hub">
                        <Mark />
                    </Link>
                    <HubNav compact className="flex-1" />
                    <Suspense fallback={<UserSkeleton compact />}>
                        <UserCard compact />
                    </Suspense>
                </header>
                {/* no padding or width cap here: most pages wrap themselves in
                    PageContainer; the SOW editor runs edge to edge */}
                <main className="w-full min-w-0 flex-1">{children}</main>
            </div>
            {/* "Saved" and similar confirmations; the hub has no dark mode */}
            <Toaster theme="light" position="bottom-right" />
            <EscapeBlur />
        </div>
    );
}

async function UserCard({ compact }: { compact?: boolean }) {
    // auth() calls new Date() to check the session's expiry; io() marks
    // everything after it as request-time so prerendering doesn't trip on that
    await io();
    const session = await auth();
    const user = session?.user;
    // the proxy sends signed-out visitors to /login before they get here
    if (!user) return null;
    const name = user.name ?? user.email ?? "Member";

    return (
        <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
            <Avatar name={name} size={28} />
            {!compact && (
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{name}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{user.email}</span>
                </span>
            )}
            <form
                action={async () => {
                    "use server";
                    await signOut({ redirectTo: "/login" });
                }}
            >
                <button
                    type="submit"
                    aria-label="Sign out"
                    title="Sign out"
                    className="rounded-md p-1.5 text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground"
                >
                    <LogOutIcon className="size-3.5" />
                </button>
            </form>
        </div>
    );
}

// same size as UserCard so nothing jumps when it streams in
function UserSkeleton({ compact }: { compact?: boolean }) {
    return (
        <div className="flex items-center gap-2.5 px-2 py-1.5">
            <span className="size-7 shrink-0 rounded-full bg-black/[0.06]" />
            {!compact && (
                <span className="flex-1 space-y-1.5">
                    <span className="block h-2.5 w-24 rounded bg-black/[0.06]" />
                    <span className="block h-2 w-32 rounded bg-black/[0.04]" />
                </span>
            )}
        </div>
    );
}
