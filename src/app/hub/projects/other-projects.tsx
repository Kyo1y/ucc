import Link from "next/link";
import { Avatar, Pill } from "@/components/brand";
import { ProfileLink } from "@/components/hub/ui";
import type { listActiveClients } from "@/lib/clients";
import type { Summary } from "./summary";

type Clients = Awaited<ReturnType<typeof listActiveClients>>;

// Projects you're not on: just enough to know what they are and who to ask.
// Two columns; the name's link covers the entry, and the PM opens their profile.
// Name and status on the first line, client and PM on the second
export function OtherProjects({ projects, clients }: { projects: Summary[]; clients: Clients }) {
    const clientName = (id: string) => clients.find((c) => c.id === id)?.name ?? "Archived client";
    return (
        <section aria-label="Other projects" className="reveal">
            <h2 className="mb-3 text-[15px] font-semibold">Other projects</h2>
            {/* the 1px gap over a grey background draws the lines between entries */}
            <ul className="surface grid gap-px overflow-hidden bg-black/[0.06] md:grid-cols-2">
                {projects.map((p) => (
                    <li key={p.id} className="relative h-full bg-card px-4 py-3 transition hover:bg-secondary">
                            <span className="flex items-center justify-between gap-3">
                                <Link
                                    href={`/hub/projects/${p.id}`}
                                    className="min-w-0 truncate text-[14px] leading-snug font-medium tracking-tight outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset"
                                >
                                    {p.name}
                                </Link>
                                {p.status === "ongoing"
                                    ? <Pill tone="success"><span className="size-1.5 rounded-full bg-current" />Ongoing</Pill>
                                    : <Pill tone="accent"><span className="size-1.5 rounded-full bg-current" />Open</Pill>}
                            </span>
                            <span className="mt-1.5 flex items-center justify-between gap-3 text-[13px]">
                                <span className="min-w-0 truncate text-muted-foreground">{clientName(p.clientId)}</span>
                                {p.pm ? (
                                    <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
                                        <span className="text-muted-foreground">led by</span>
                                        <ProfileLink id={p.pm.memberId} className="inline-flex items-center gap-1.5">
                                            <Avatar name={p.pm.name} size={20} className="pointer-events-none" />
                                            {p.pm.name}
                                        </ProfileLink>
                                    </span>
                                ) : (
                                    <span className="shrink-0 text-muted-foreground">No lead yet</span>
                                )}
                            </span>
                    </li>
                ))}
                {/* an odd count leaves the last row half empty: fill it so no grey shows */}
                {projects.length % 2 === 1 && <li aria-hidden className="hidden bg-card md:block" />}
            </ul>
        </section>
    );
}
