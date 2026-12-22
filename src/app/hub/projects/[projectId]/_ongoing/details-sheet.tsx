"use client";

import { ProfileLink } from "@/components/hub/ui";
import { Building2Icon, CalendarClockIcon, ExternalLinkIcon, FileTextIcon, FolderOpenIcon, MailIcon, NetworkIcon, UsersIcon } from "lucide-react";
import { Avatar } from "@/components/brand";
import { cn } from "@/lib/utils";
import { BlockTitle } from "../_sow/ui";
import { nyDay } from "@/domain/checkIns";
import { fmtShort } from "../_sow/dates";
import { useOngoing } from "./store";
import { Contact, FileChip, FileIcon, Sheet } from "./bits";

// The things that rarely change and are rarely needed: who's on it, who
// they answer to, when they meet, who to call, the paperwork
export function DetailsSheet() {
    const { detailsOpen, setDetailsOpen, project } = useOngoing();
    return (
        <Sheet open={detailsOpen} onClose={() => setDetailsOpen(false)} label="Project details" tabCloses>
            <div className="min-w-0 flex-1 overflow-y-auto wrap-anywhere px-6 pt-6 pb-10 sm:px-8">
                <p className="text-[13px] text-muted-foreground">Project details</p>
                <h2 className="mt-1 pr-10 text-[22px] leading-tight font-semibold tracking-tight">{project.name}</h2>
                <p className="mt-1 whitespace-pre-wrap wrap-anywhere text-[14px] text-muted-foreground">{project.description}</p>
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
    const { team } = useOngoing();
    return (
        <Section title="Team" icon={<UsersIcon />} meta={team.length}>
            <ul className="flex flex-col gap-2">
                {team.map((m) => (
                    <li key={m.memberId} className="flex items-center gap-2.5">
                        <Avatar name={m.name} size={28} />
                        <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{m.name}</span>
                            <span className="block text-[11px] text-muted-foreground">{m.projectRole === "manager" ? "Project manager" : "Analyst"}</span>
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
    const { oversight } = useOngoing();
    return (
        <Section title="Chain of command" icon={<NetworkIcon />}>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5">
                {oversight.map((o) => (
                    <div key={o.label} className="contents">
                        <dt className="text-muted-foreground">{o.label}</dt>
                        <dd className="truncate text-right"><ProfileLink id={o.id}>{o.name}</ProfileLink></dd>
                    </div>
                ))}
            </dl>
        </Section>
    );
}

function ClientSection() {
    const { client } = useOngoing();
    return (
        <Section title="Client" icon={<Building2Icon />}>
            {client ? (
                <>
                    <p className="font-medium">{client.name}</p>
                    <Contact name={client.contactName} email={client.email} phone={client.phone} />
                    {client.secondaryContactName && <Contact name={client.secondaryContactName} email={client.secondaryEmail} phone={client.secondaryPhone} />}
                </>
            ) : <p className="text-muted-foreground">Client archived</p>}
        </Section>
    );
}

function MeetingsSection() {
    const { meetings, today } = useOngoing();
    return (
        <Section title="Meetings" icon={<CalendarClockIcon />}>
            <ul className="flex flex-col gap-2.5">
                {meetings.map((m) => (
                    <li key={m.label} className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0">
                            <span className="block font-medium">{m.label}</span>
                            <span className="block text-[12px] text-muted-foreground">{m.when} · {m.length}</span>
                        </span>
                        <span className={cn("shrink-0 text-[12px] tabular-nums", m.next === today ? "font-medium text-primary" : "text-muted-foreground")}>
                            {m.next === today ? "Today" : `Next ${fmtShort(m.next)}`}
                        </span>
                    </li>
                ))}
            </ul>
        </Section>
    );
}

// the SOW and the project's own reference files; everything else is under Files
function DocumentsSection() {
    const { files, project } = useOngoing();
    const signed = files.find((f) => f.scope === "sow");
    const projectFiles = files.filter((f) => f.scope === "project");
    return (
        <Section title="Documents" icon={<FileTextIcon />}>
            <ul className="-mx-2 flex flex-col">
                <DocLink href={`/hub/projects/${project.id}/sow`} icon={<FileTextIcon className="size-3.5 text-primary" />}>
                    Statement of work
                </DocLink>
                {signed && (
                    <DocLink href={signed.url} external icon={<FileIcon kind="pdf" />}>
                        Signed SOW <span className="text-muted-foreground">· {fmtShort(nyDay(signed.createdAt))}</span>
                    </DocLink>
                )}
                {project.driveFolderId && <DocLink href={`https://drive.google.com/drive/folders/${project.driveFolderId}`} external icon={<FolderOpenIcon className="size-3.5 text-muted-foreground" />}>
                    Drive folder <ExternalLinkIcon className="size-3 text-muted-foreground/60" />
                </DocLink>}
            </ul>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
                {projectFiles.map((f) => <FileChip key={f.id} file={f} />)}
            </div>
        </Section>
    );
}

function DocLink({ icon, href, external, children }: { icon: React.ReactNode; href: string; external?: boolean; children: React.ReactNode }) {
    return (
        <li>
            <a href={href} target={external ? "_blank" : undefined} rel={external ? "noreferrer" : undefined} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition hover:bg-secondary/70">
                {icon}
                <span className="inline-flex min-w-0 items-center gap-1 truncate">{children}</span>
            </a>
        </li>
    );
}
