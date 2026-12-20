import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import { Avatar, Pill } from "@/components/brand";
import { Empty } from "@/components/hub/ui";
import type { listActiveClients } from "@/lib/clients";
import type { listActiveProjects, getMemberProjectIds } from "@/lib/projects";

type Projects = Awaited<ReturnType<typeof listActiveProjects>>;
type Clients = Awaited<ReturnType<typeof listActiveClients>>;
type Props = {
    projects: Projects;
    clients: Clients;
    memberships: Awaited<ReturnType<typeof getMemberProjectIds>>;
    isEboard: boolean;
};

const createdFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

export function ActiveProjects({ projects, clients, memberships, isEboard }: Props) {
    if (projects.length === 0) return <Empty>No active projects yet.</Empty>;

    // running projects first, then the ones still in the SOW stage
    const ongoing = projects.filter((p) => p.status === "ongoing");
    const open = projects.filter((p) => p.status === "open");
    const ordered = [...ongoing, ...open];
    const memberProjectIds = new Set(memberships.map((m) => m.projectId));
    const groups = (isEboard ? [
        { title: "Ongoing", items: ongoing },
        { title: "Open", items: open },
    ] : [
        { title: "My projects", items: ordered.filter((p) => memberProjectIds.has(p.id)) },
        { title: "Other projects · Read only", items: ordered.filter((p) => !memberProjectIds.has(p.id)) },
    ]).filter((g) => g.items.length > 0);

    return (
        <>
            {groups.map((g) => (
                <section key={g.title} aria-label={`${g.title} projects`} className="reveal mb-10">
                    <h2 className="mb-3 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">{g.title}</h2>
                    <ul className="surface divide-y divide-black/[0.05] overflow-hidden">
                        {g.items.map((p) => (
                            <ProjectRow key={p.id} project={p} clientName={clients.find((c) => c.id === p.clientId)?.name} />
                        ))}
                    </ul>
                </section>
            ))}
        </>
    );
}

// clientName is undefined if the client was archived
function ProjectRow({ project: p, clientName }: { project: Projects[number]; clientName?: string }) {
    return (
        <li>
            <Link href={`/hub/projects/${p.id}`} className="flex w-full items-center gap-4 px-5 py-4 transition hover:bg-secondary/50">
                <Avatar name={clientName ?? p.name} size={38} />
                <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium">{p.name}</p>
                    <p className="truncate text-[13px] text-muted-foreground">
                        {clientName ?? "Archived client"}
                        {p.description && ` · ${p.description}`}
                    </p>
                </div>
                <p className="hidden shrink-0 text-right text-[13px] whitespace-nowrap text-muted-foreground sm:block">Created {createdFormat.format(p.createdAt)}</p>
                <div className="hidden w-24 justify-end md:flex">
                    <Pill tone={p.status === "ongoing" ? "success" : "accent"}>
                        <span className="size-1.5 rounded-full bg-current" />
                        {p.status === "ongoing" ? "Ongoing" : "Open"}
                    </Pill>
                </div>
                <ChevronRightIcon className="size-4 text-muted-foreground/60" />
            </Link>
        </li>
    );
}
