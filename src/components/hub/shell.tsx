import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { LogOutIcon } from "lucide-react";
import { auth, signOut } from "@/auth";
import { Avatar, Mark } from "@/components/brand";
import { getMember } from "@/lib/members";
import { Toaster } from "@/components/ui/sonner";
import { EscapeBlur } from "./escape-blur";
import { HubNav } from "./nav";
import { DrawerProvider, MenuButton, Sidebar } from "./drawer";

export function HubShell({ children }: { children: React.ReactNode }) {
    return (
        <DrawerProvider>
            <div className="flex min-h-(--hub-viewport-height) bg-background">
                {/* the sidebar from lg up; below that, a drawer the top bar's ☰ opens */}
                <Sidebar>
                    <span className="flex items-center gap-2 px-2 text-[15px] font-semibold tracking-tight">
                        <Mark /> UCC Hub
                    </span>
                    {/* ⌘K search goes here later */}
                    <HubNav className="mt-6" />
                    <div className="mt-auto">
                        {/* auth() reads cookies, so it streams in after the static shell */}
                        <Suspense fallback={<UserSkeleton />}>
                            <UserCard />
                        </Suspense>
                    </div>
                </Sidebar>

                <div className="flex min-w-0 flex-1 flex-col">
                    {/* phones and tablets: a bar with the menu button in place of the sidebar */}
                    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-black/[0.06] bg-card px-4 lg:hidden">
                        <MenuButton />
                        <span className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
                            <Mark /> UCC Hub
                        </span>
                    </header>
                    {/* no padding or width cap here: most pages wrap themselves in
                        PageContainer; the SOW editor runs edge to edge */}
                    <main className="w-full min-w-0 flex-1">{children}</main>
                </div>
                {/* "Saved" and similar confirmations; the hub has no dark mode */}
                <Toaster theme="light" position="bottom-right" />
                <EscapeBlur />
            </div>
        </DrawerProvider>
    );
}

async function UserCard() {
    // auth() calls new Date() to check the session's expiry; io() marks
    // everything after it as request-time so prerendering doesn't trip on that
    await io();
    const session = await auth();
    const user = session?.user;
    // the proxy sends signed-out visitors to /login before they get here
    if (!user) return null;
    // the name UCC has on file, not Google's display name; an old session without a
    // memberId falls back to what Google sent
    const member = user.memberId ? await getMember(user.memberId) : undefined;
    const name = member?.name ?? user.name ?? user.email ?? "Member";
    const email = member?.email ?? user.email;

    return (
        <div className="flex items-center gap-1 rounded-lg">
            {/* the person's own profile */}
            <Link
                // memberId is set at sign-in; an old session without one lands on the hub
                href={user.memberId ? `/hub/members/${user.memberId}` : "/hub"}
                className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 py-1.5 transition hover:bg-sidebar-accent"
            >
                <Avatar name={name} size={28} />
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{name}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{email}</span>
                </span>
            </Link>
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
function UserSkeleton() {
    return (
        <div className="flex items-center gap-2.5 px-2 py-1.5">
            <span className="size-7 shrink-0 rounded-full bg-black/[0.06]" />
            <span className="flex-1 space-y-1.5">
                <span className="block h-2.5 w-24 rounded bg-black/[0.06]" />
                <span className="block h-2 w-32 rounded bg-black/[0.04]" />
            </span>
        </div>
    );
}
