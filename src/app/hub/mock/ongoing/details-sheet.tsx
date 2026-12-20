"use client";

import { Building2Icon, CalendarClockIcon, ExternalLinkIcon, FileTextIcon, FolderOpenIcon, MailIcon, NetworkIcon, UsersIcon } from "lucide-react";
import { Avatar } from "@/components/brand";
import { cn } from "@/lib/utils";
import { BlockTitle } from "@/app/hub/projects/[projectId]/_sow/ui";
import { fmtShort } from "@/app/hub/projects/[projectId]/_sow/dates";
import { TODAY } from "./data";
import { useMock } from "./store";
import { Contact, FileChip, FileIcon, Sheet } from "./bits";

// The things that rarely change and are rarely needed: who's on it, who
// they answer to, when they meet, who to call, the paperwork
export function DetailsSheet() {
    const { detailsOpen, setDetailsOpen, project } = useMock();
    return (
        <Sheet open={detailsOpen} onClose={() => setDetailsOpen(false)} label="Project details" fromBottom>
            <div className="flex-1 overflow-y-auto px-6 pt-6 pb-10 sm:px-8">
                <p className="text-[13px] text-muted-foreground">Project details</p>
                <h2 className="mt-1 pr-10 text-[22px] leading-tight font-semibold tracking-tight">{project.name}</h2>
                <p className="mt-1 text-[14px] text-muted-foreground">{project.description}</p>
                <div className="mt-6 flex flex-col divide-y divide-black/[0.06]">
                    <TeamSection />
                    <ChainSection />
                    <ClientSection />
                    <MeetingsSection />
                    <DocumentsSection />
                </div>
            </div>
        </Sheet>
    );
}

function Section({ title, icon, meta, children }: { title: string; icon: React.ReactNode; meta?: React.ReactNode; children: React.ReactNode }) {
    return (
        <section className="py-4 text-[13px]">
            <BlockTitle title={title} icon={icon} meta={meta} compact className="mb-2.5" />
            {children}
        </section>
    );
}

function TeamSection() {
    const { team } = useMock();
    return (
        <Section title="Team" icon={<UsersIcon />} meta={team.length}>
            <ul className="flex flex-col gap-2">
                {team.map((m) => (
                    <li key={m.id} className="flex items-center gap-2.5">
                        <Avatar name={m.name} size={28} />
                        <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{m.name}</span>
                            <span className="block text-[11px] text-muted-foreground">{m.role === "manager" ? "Project manager" : "Analyst"}</span>
                        </span>
                        <a href={`mailto:${m.email}`} title={m.email} aria-label={`Email ${m.name}`} className="rounded-md p-1 text-muted-foreground transition hover:bg-secondary hover:text-foreground">
                            <MailIcon className="size-3.5" />
                        </a>
                    </li>
                ))}
            </ul>
        </Section>
    );
}

// who the PM answers to, from the SOW
function ChainSection() {
    const { oversight } = useMock();
    return (
        <Section title="Chain of command" icon={<NetworkIcon />}>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5">
                {oversight.map((o) => (
                    <div key={o.label} className="contents">
                        <dt className="text-muted-foreground">{o.label}</dt>
                        <dd className="truncate text-right">{o.name}</dd>
                    </div>
                ))}
            </dl>
        </Section>
    );
}

function ClientSection() {
    const { client } = useMock();
    return (
        <Section title="Client" icon={<Building2Icon />}>
            <p className="font-medium">{client.name}</p>
            <Contact name={client.contactName} email={client.email} phone={client.phone} />
            {client.secondaryContactName && <Contact name={client.secondaryContactName} email={client.secondaryEmail} />}
        </Section>
    );
}

function MeetingsSection() {
    const { meetings } = useMock();
    return (
        <Section title="Meetings" icon={<CalendarClockIcon />}>
            <ul className="flex flex-col gap-2.5">
                {meetings.map((m) => (
                    <li key={m.label} className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0">
                            <span className="block font-medium">{m.label}</span>
                            <span className="block text-[12px] text-muted-foreground">{m.when} · {m.length}</span>
                        </span>
                        <span className={cn("shrink-0 text-[12px] tabular-nums", m.next === TODAY ? "font-medium text-primary" : "text-muted-foreground")}>
                            {m.next === TODAY ? "Today" : `Next ${fmtShort(m.next)}`}
                        </span>
                    </li>
                ))}
            </ul>
        </Section>
    );
}

// the SOW and the project's own reference files; everything else is under Files
function DocumentsSection() {
    const { files, notWired } = useMock();
    const signed = files.find((f) => f.scope === "sow");
    const projectFiles = files.filter((f) => f.scope === "project");
    return (
        <Section title="Documents" icon={<FileTextIcon />}>
            <ul className="-mx-2 flex flex-col">
                <DocLink onClick={() => notWired("Open the SOW (read-only)")} icon={<FileTextIcon className="size-3.5 text-primary" />}>
                    Statement of work
                </DocLink>
                {signed && (
                    <DocLink onClick={() => notWired("Open the signed SOW")} icon={<FileIcon kind="pdf" />}>
                        Signed SOW <span className="text-muted-foreground">· {fmtShort(signed.createdAt)}</span>
                    </DocLink>
                )}
                <DocLink onClick={() => notWired("Open the Drive folder")} icon={<FolderOpenIcon className="size-3.5 text-muted-foreground" />}>
                    Drive folder <ExternalLinkIcon className="size-3 text-muted-foreground/60" />
                </DocLink>
            </ul>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
                {projectFiles.map((f) => <FileChip key={f.id} file={f} />)}
            </div>
        </Section>
    );
}

function DocLink({ icon, onClick, children }: { icon: React.ReactNode; onClick: () => void; children: React.ReactNode }) {
    return (
        <li>
            <button type="button" onClick={onClick} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition hover:bg-secondary/70">
                {icon}
                <span className="inline-flex min-w-0 items-center gap-1 truncate">{children}</span>
            </button>
        </li>
    );
}
