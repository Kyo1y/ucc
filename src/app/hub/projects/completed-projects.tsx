import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import { Avatar } from "@/components/brand";

export type CompletedProject = {
    id: string;
    name: string;
    client: string;
    // the last term it ran in, like "Fall 2026"
    term: string | null;
    pm: { id: string; name: string } | null;
    // the person looking was on its team
    yours: boolean;
};

// Finished projects, newest first, folded under one line until someone opens it.
// A <details>, so it opens and closes without any script. Each row opens the
// project, read-only
export function CompletedProjects({ projects }: { projects: CompletedProject[] }) {
    if (projects.length === 0) return null;
    return (
        <details className="group reveal mt-10">
            <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-lg py-1 pr-2 text-[15px] font-semibold outline-none select-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden">
                <ChevronRightIcon aria-hidden className="size-4 text-muted-foreground transition group-open:rotate-90" />
                Completed
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[12px] font-medium text-muted-foreground tabular-nums">{projects.length}</span>
            </summary>
            <ul className="surface mt-3 divide-y divide-black/[0.06] overflow-hidden">
                {projects.map((p) => (
                    <li key={p.id} className="relative flex items-center gap-3 px-4 py-2.5 transition hover:bg-secondary/50">
                        <span className="min-w-0 flex-1 truncate text-[13px]">
                            {/* the name's link covers the row */}
                            <Link
                                href={`/hub/projects/${p.id}`}
                                className="font-medium tracking-tight outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset"
                            >
                                {p.name}
                            </Link>
                            <span className="text-muted-foreground"> · {[p.client, p.term].filter(Boolean).join(", ")}</span>
                        </span>
                        {p.yours && <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-primary">You</span>}
                        {p.pm && (
                            // above the row's link, so the face opens the PM's profile
                            <Link href={`/hub/members/${p.pm.id}`} title={`Led by ${p.pm.name}`} className="relative z-10 shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary">
                                <Avatar name={p.pm.name} size={22} className="pointer-events-none" />
                                <span className="sr-only">Led by {p.pm.name}</span>
                            </Link>
                        )}
                    </li>
                ))}
            </ul>
        </details>
    );
}
