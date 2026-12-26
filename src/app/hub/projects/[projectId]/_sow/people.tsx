"use client";

import { ProfileLink } from "@/components/hub/ui";
import { Fragment, useEffect, useLayoutEffect, useOptimistic, useRef, useState, useSyncExternalStore } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { toast } from "sonner";
import { Building2Icon, CheckIcon, MailIcon, NetworkIcon, PhoneIcon, PlusIcon, SearchIcon, UsersIcon, XIcon } from "lucide-react";
import { Avatar } from "@/components/brand";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { assignToProjectAction } from "../../actions/projectMembers/assignToProject";
import { removeFromProjectAction } from "../../actions/projectMembers/removeFromProject";
import { updateProjectRoleAction } from "../../actions/projectMembers/updateProjectRole";
import { updateSowAction } from "../../actions/sow/updateSow";
import { useSow, type TeamMember } from "./context";
import { POSITIONS, TARGET, type Position } from "./checks";
import { REVEAL_EVENT } from "./jump";
import { BlockTitle, DIM_WHEN_READY, EditableText, SaveDot, hints, useSave } from "./ui";

// Who's involved. Every slot works the same way: click it to pick someone
// from a search list, × to clear it. Empty slots the SOW needs are amber.
//
// On wide screens the column is one screen tall and never scrolls: client
// and chain of command take what they need, the team gets the rest. When the
// team has more people than fit, the last line becomes "+N more" and the
// whole team opens on hover
export function People() {
    return (
        <div className="flex flex-col divide-y divide-black/[0.06]">
            <ClientSection />
            <TeamSection />
            <ChainSection />
        </div>
    );
}

// ---- narrow screens ----

// wide enough for the people column next to the SOW (Tailwind's lg). The
// server renders the wide layout; narrow screens switch after hydration
const WIDE = "(min-width: 64rem)";
export function useWide() {
    return useSyncExternalStore(
        (cb) => {
            const mq = window.matchMedia(WIDE);
            mq.addEventListener("change", cb);
            return () => mq.removeEventListener("change", cb);
        },
        () => window.matchMedia(WIDE).matches,
        () => true,
    );
}

// where the column doesn't fit: a round button pinned top right opens the
// same people UI as a sidebar from the right. An amber dot on the button
// says a slot the SOW needs is still empty. The checklist's "Pick a…" items
// open it too (jumpTo asks for it with REVEAL_EVENT)
export function PeopleDrawer() {
    const { checks, canEdit, ready } = useSow();
    const [open, setOpen] = useState(false);
    const missing = canEdit && checks.some((c) => c.group === "People" && !c.done);

    useEffect(() => {
        const onReveal = (e: Event) => {
            if ((e as CustomEvent<string>).detail.startsWith("slot-")) setOpen(true);
        };
        document.addEventListener(REVEAL_EVENT, onReveal);
        return () => document.removeEventListener(REVEAL_EVENT, onReveal);
    }, []);

    return (
        <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
            <DialogPrimitive.Trigger
                aria-label={missing ? "People (something's missing)" : "People"}
                title="People"
                // below the phone top bar; top right on tablets
                className="fixed top-[4.25rem] right-3 z-30 flex size-11 items-center justify-center rounded-full bg-white/85 text-foreground/80 shadow-[0_8px_30px_rgba(0,0,0,0.12)] ring-1 ring-black/[0.08] backdrop-blur-xl backdrop-saturate-150 transition outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95 data-popup-open:opacity-0 md:top-3"
            >
                <UsersIcon className="size-[18px]" />
                {missing && <span className="absolute top-2 right-2 size-2 rounded-full bg-warning ring-2 ring-white" />}
            </DialogPrimitive.Trigger>
            <DialogPrimitive.Portal>
                <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/15 duration-200 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
                <DialogPrimitive.Popup className="fixed inset-y-0 right-0 z-50 flex w-[19rem] max-w-[88vw] flex-col bg-card shadow-2xl ring-1 ring-black/[0.08] duration-250 ease-out outline-none data-open:animate-in data-open:slide-in-from-right data-closed:animate-out data-closed:slide-out-to-right">
                    <div className="flex h-12 shrink-0 items-center border-b border-black/[0.06] pr-2 pl-4">
                        <DialogPrimitive.Title className="text-[14px] font-semibold">People</DialogPrimitive.Title>
                        <DialogPrimitive.Close aria-label="Close" className="ml-auto rounded-md p-1.5 text-muted-foreground transition hover:bg-secondary hover:text-foreground">
                            <XIcon className="size-4" />
                        </DialogPrimitive.Close>
                    </div>
                    {/* darkens once the SOW is ready, like the page */}
                    <div data-ready={ready || undefined} className={cn("group/sow min-h-0 flex-1 overflow-y-auto overscroll-contain bg-card", DIM_WHEN_READY)}>
                        <People />
                    </div>
                </DialogPrimitive.Popup>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}

function Group({ ref, title, icon, block, meta, children }: {
    ref?: React.Ref<HTMLElement>; title: string; icon: React.ReactNode; block?: "team" | "chain"; meta?: React.ReactNode; children: React.ReactNode;
}) {
    return (
        <section ref={ref} aria-label={title} className="shrink-0 px-4 py-3.5">
            <BlockTitle title={title} icon={icon} block={block} meta={meta} compact className="mb-2" />
            {children}
        </section>
    );
}

// ---- client ----

// static info (edited on the client, not in the SOW), so it's dense: the
// client's name, then one line per contact
function ClientSection() {
    const { client } = useSow();
    const contacts = client
        ? [
            { name: client.contactName ?? client.name, email: client.email, phone: client.phone },
            ...(client.secondaryContactName
                ? [{ name: client.secondaryContactName, email: client.secondaryEmail, phone: client.secondaryPhone }]
                : []),
        ]
        : [];
    return (
        <Group title="Client" icon={<Building2Icon />}>
            {!client ? (
                <p className="text-[13px] text-muted-foreground">This project&apos;s client is archived.</p>
            ) : (
                <>
                    <p className="mb-1 truncate text-[14px] font-semibold tracking-[-0.01em]">{client.name}</p>
                    <div className="-mx-2">
                        {contacts.map((c) => (
                            <div key={c.name} className="group flex h-8 items-center gap-2 rounded-md px-2 hover:bg-secondary/70">
                                <Avatar name={c.name} size={20} />
                                <p title={[c.name, c.email, c.phone].filter(Boolean).join(" · ")} className="min-w-0 flex-1 truncate text-[13px]">
                                    <span className="font-medium">{c.name}</span>
                                    {c.email && <span className="text-muted-foreground"> · {c.email}</span>}
                                </p>
                                {/* one click to copy: what you actually do with a contact while writing a SOW */}
                                <div className="flex opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
                                    {c.email && <CopyButton text={c.email} label="email" />}
                                    {c.phone && <CopyButton text={c.phone} label="phone" />}
                                </div>
                            </div>
                        ))}
                    </div>
                </>
            )}
        </Group>
    );
}

function CopyButton({ text, label }: { text: string; label: "email" | "phone" }) {
    const [copied, setCopied] = useState(false);
    return (
        <button
            type="button"
            title={`Copy ${label}: ${text}`}
            aria-label={`Copy ${label}`}
            onClick={() => {
                void navigator.clipboard?.writeText(text);
                setCopied(true);
                setTimeout(() => setCopied(false), 1200);
            }}
            className="rounded-md p-1 text-muted-foreground transition hover:bg-black/[0.05] hover:text-foreground [&_svg]:size-3.5"
        >
            {copied ? <CheckIcon className="text-success" /> : label === "email" ? <MailIcon /> : <PhoneIcon />}
        </button>
    );
}

// ---- team ----

const ROW_H = 40; // h-10
const ROW_GAP = 2; // gap-0.5

// how many team rows fit. The column is one screen tall: the team gets
// whatever client and chain of command leave, and the sections stay packed at
// the top. Only on wide screens, where the column has that fixed height;
// below it (the drawer scrolls), no limit
function useRowsThatFit() {
    const sectionRef = useRef<HTMLElement>(null);
    const listRef = useRef<HTMLDivElement>(null);
    const [fit, setFit] = useState(Infinity);
    useLayoutEffect(() => {
        const section = sectionRef.current;
        const list = listRef.current;
        const column = section?.parentElement?.parentElement;
        if (!section || !list || !column) return;
        const wide = window.matchMedia(WIDE);
        const siblings = [...section.parentElement!.children].filter((el) => el !== section);
        function measure() {
            if (!wide.matches) return setFit(Infinity);
            const others = siblings.reduce((sum, el) => sum + (el as HTMLElement).offsetHeight, 0);
            // the section's own header, padding and Add people button
            const chrome = section!.offsetHeight - list!.offsetHeight;
            const room = column!.clientHeight - others - chrome;
            setFit(Math.max(1, Math.floor((room + ROW_GAP) / (ROW_H + ROW_GAP))));
        }
        const ro = new ResizeObserver(measure);
        ro.observe(column);
        siblings.forEach((el) => ro.observe(el));
        wide.addEventListener("change", measure);
        measure();
        return () => {
            ro.disconnect();
            wide.removeEventListener("change", measure);
        };
    }, []);
    return [sectionRef, listRef, fit] as const;
}

type Role = TeamMember["projectRole"];
type Entry = { key: string; member?: TeamMember; node: React.ReactNode };

function TeamSection() {
    const { projectId, team, members, canEdit, isEboard } = useSow();
    const [sectionRef, listRef, fit] = useRowsThatFit();
    const [saveState, save] = useSave();
    // someone removed is gone at once, while the server catches up
    const [shown, hide] = useOptimistic(team, (list, memberId: string) => list.filter((t) => t.memberId !== memberId));
    const managers = shown.filter((t) => t.projectRole === "manager");
    const analysts = shown.filter((t) => t.projectRole === "analyst");
    // anyone on the project, in any role, can't be added again; only regular members join projects
    const onProject = new Set(team.map((t) => t.memberId));
    const candidates = members.filter((m) => m.role === "member" && !onProject.has(m.id));
    // only e-board adds or removes PMs and changes roles; the PM handles analysts
    const canManage = canEdit && isEboard;

    function add(memberId: string, projectRole: Role) {
        save(() => assignToProjectAction({ projectId, memberId, projectRole }));
    }
    function setRole(t: TeamMember, projectRole: Role) {
        save(() => updateProjectRoleAction({ projectId, memberId: t.memberId, projectRole }), {
            onSaved: () => toast(`${t.name} is now ${projectRole === "manager" ? "a project manager" : "an analyst"}`),
        });
    }
    // removed right away; Undo adds them back in the same role. A draft SOW's
    // project hasn't started, so there are no task assignments to lose
    function remove(t: TeamMember) {
        save(() => removeFromProjectAction({ projectId, memberId: t.memberId }), {
            optimistic: () => hide(t.memberId),
            onSaved: () => toast(`${t.name} removed from the project`, {
                action: { label: "Undo", onClick: () => add(t.memberId, t.projectRole) },
            }),
        });
    }

    const row = (t: TeamMember) => {
        const isPm = t.projectRole === "manager";
        const role = isPm ? "PM" : "Analyst";
        return (
            <div className="group flex h-10 items-center gap-2.5 rounded-lg px-2 hover:bg-secondary/70">
                <Avatar name={t.name} size={28} />
                <div className="min-w-0 flex-1">
                    <ProfileLink id={t.memberId} className="block truncate text-[13.5px] leading-snug font-medium">{t.name}</ProfileLink>
                    <p className="truncate text-[12px] text-muted-foreground">{t.email}</p>
                </div>
                {/* the role is a switch for e-board: click to flip PM ⇄ analyst */}
                {canManage ? (
                    <button
                        type="button"
                        title={isPm ? "Make analyst" : "Make project manager"}
                        onClick={() => setRole(t, isPm ? "analyst" : "manager")}
                        className={cn(
                            "rounded-full px-2 py-0.5 text-[11px] font-medium transition",
                            isPm ? "bg-accent text-primary hover:bg-primary/15" : "bg-secondary text-muted-foreground hover:bg-black/[0.08] hover:text-foreground",
                        )}
                    >
                        {role}
                    </button>
                ) : (
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", isPm ? "bg-accent text-primary" : "bg-secondary text-muted-foreground")}>{role}</span>
                )}
                {(isPm ? canManage : canEdit) && <ClearButton label={`Remove ${t.name}`} onClick={() => remove(t)} />}
            </div>
        );
    };

    // PMs first, so they're the ones that stay in view
    const entries: Entry[] = [
        ...(managers.length === 0
            ? [{
                key: "empty-pm",
                // the checklist's "Add a project manager" lands on this line, not the whole list
                node: (
                    <div id={TARGET.pm} data-flash className="rounded-lg">
                        {canManage ? (
                            <PersonPicker title="Add a project manager" candidates={candidates} onPick={(id) => add(id, "manager")} trigger={<EmptySlot label="Project manager" needed />} />
                        ) : (
                            <EmptySlot label="Project manager" needed={canEdit} />
                        )}
                    </div>
                ),
            }]
            : []),
        ...[...managers, ...analysts].map((t) => ({ key: t.memberId, member: t, node: row(t) })),
    ];
    // one more than fits: the last line becomes "+N more"
    const visible = entries.length > fit ? entries.slice(0, fit - 1) : entries;
    const overflow = entries.slice(visible.length);

    return (
        <Group
            ref={sectionRef}
            title="Team"
            icon={<UsersIcon />}
            block="team"
            meta={<><SaveDot state={saveState} />{shown.length}</>}
        >
            <div ref={listRef} className="-mx-2 flex flex-col gap-0.5 rounded-lg">
                {visible.map((e) => <Fragment key={e.key}>{e.node}</Fragment>)}
                {overflow.length > 0 && <MoreTeam hidden={overflow} all={entries} />}
            </div>
            {canEdit && (
                <PersonPicker
                    title="Add to the team"
                    candidates={candidates}
                    // only e-board picks the role; the PM adds analysts
                    roles={canManage}
                    defaultRole={canManage && managers.length === 0 ? "manager" : "analyst"}
                    onPick={add}
                    trigger={
                        <span className="mt-1 -ml-1 inline-flex h-7 items-center gap-1 rounded-md px-1.5 text-[12.5px] font-medium text-primary transition hover:bg-accent">
                            <PlusIcon className="size-3.5" /> Add people
                        </span>
                    }
                />
            )}
        </Group>
    );
}

// the last line when the team doesn't fit: the faces of who's hidden and a
// count. Hovering (or clicking) opens the whole team; every row still works
function MoreTeam({ hidden, all }: { hidden: Entry[]; all: Entry[] }) {
    const faces = hidden.flatMap((h) => (h.member ? [h.member] : [])).slice(0, 3);
    return (
        <Popover>
            <PopoverTrigger
                openOnHover
                delay={100}
                className="flex h-10 w-full shrink-0 items-center gap-2.5 rounded-lg px-2 text-left outline-none hover:bg-secondary/70 focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:bg-secondary/70"
            >
                <span className="flex shrink-0 -space-x-1.5">
                    {faces.map((m) => <Avatar key={m.memberId} name={m.name} size={20} className="ring-2 ring-card" />)}
                </span>
                <span className="text-[13px] font-medium">+{hidden.length} more</span>
            </PopoverTrigger>
            <PopoverContent side="left" align="end" sideOffset={12} className="w-72 p-1.5">
                <p className="px-2 pt-1 pb-1.5 text-[12px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">Team · {all.filter((e) => e.member).length}</p>
                <div className="flex max-h-[calc(70vh/var(--hub-scale))] flex-col gap-0.5 overflow-y-auto">
                    {all.map((e) => <Fragment key={e.key}>{e.node}</Fragment>)}
                </div>
            </PopoverContent>
        </Popover>
    );
}

// ---- chain of command ----

function ChainSection() {
    const { projectId, sow, members, canEdit } = useSow();
    const [saveState, save] = useSave();
    // the advisor is optional and usually empty: a small "+ Advisor" in the
    // header until someone adds one, then a line like the others
    const [addingAdvisor, setAddingAdvisor] = useState(false);
    const showAdvisor = addingAdvisor || !!sow.advisor;
    const taken = POSITIONS.map((p) => sow[p.key]);
    // one person per position, and only active e-board can hold one
    const candidates = members.filter((m) => m.role === "eboard" && m.status === "active" && !taken.includes(m.id));

    function set(key: Position, label: string, id: string | null) {
        const before = sow[key];
        save(() => updateSowAction({ projectId, [key]: id }), {
            // clearing is one click, so it can be undone
            onSaved: () => {
                if (id) return;
                toast(`${label} cleared`, { action: { label: "Undo", onClick: () => save(() => updateSowAction({ projectId, [key]: before })) } });
            },
        });
    }

    return (
        <Group
            title="Chain of command"
            icon={<NetworkIcon />}
            block="chain"
            meta={
                <>
                    <SaveDot state={saveState} />
                    {canEdit && !showAdvisor && (
                        <button
                            type="button"
                            onClick={() => setAddingAdvisor(true)}
                            className="-mr-1.5 inline-flex h-6 items-center gap-0.5 rounded-full px-1.5 text-[12px] font-medium text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                        >
                            <PlusIcon className="size-3" /> Advisor
                        </button>
                    )}
                </>
            }
        >
            <div className="-mx-2 flex flex-col gap-0.5">
                {POSITIONS.map((p) => {
                    const id = sow[p.key];
                    const holder = members.find((m) => m.id === id);
                    // picked once, but since left the e-board: still shown, flagged for replacing
                    const stale = !!holder && !(holder.role === "eboard" && holder.status === "active");
                    const slot = holder ? (
                        <FilledSlot
                            // the picker is a button, so only a read-only slot links
                            profileId={canEdit ? undefined : holder.id}
                            name={holder.name}
                            role={stale ? "No longer active e-board" : p.label}
                            warning={stale}
                            onClear={canEdit ? () => set(p.key, p.label, null) : undefined}
                        />
                    ) : (
                        <EmptySlot label={p.label} needed={canEdit} />
                    );
                    return (
                        <div key={p.key} id={TARGET.position(p.key)} data-flash className="rounded-lg">
                            {canEdit ? (
                                <PersonPicker
                                    title={holder ? `Replace ${p.label.toLowerCase()}` : p.pick}
                                    candidates={candidates}
                                    onPick={(memberId) => set(p.key, p.label, memberId)}
                                    trigger={slot}
                                />
                            ) : slot}
                        </div>
                    );
                })}
                {showAdvisor && <Advisor autoFocus={addingAdvisor} onDone={() => setAddingAdvisor(false)} />}
            </div>
        </Group>
    );
}

// the advisor isn't a member: free text, saved when you leave the field.
// Left empty, the line goes away and "+ Advisor" comes back
function Advisor({ autoFocus, onDone }: { autoFocus: boolean; onDone: () => void }) {
    const { projectId, sow, canEdit } = useSow();
    const [saveState, save] = useSave();
    const advisor = sow.advisor ?? "";

    function commit(text: string) {
        save(() => updateSowAction({ projectId, advisor: text }), {
            onSaved: () => {
                if (text) return;
                onDone();
                toast("Advisor removed", { action: { label: "Undo", onClick: () => save(() => updateSowAction({ projectId, advisor })) } });
            },
        });
    }

    return (
        <div className="group flex h-10 items-center gap-2.5 rounded-lg px-2 focus-within:bg-secondary/70 hover:bg-secondary/70 animate-in fade-in duration-200">
            {advisor ? <Avatar name={advisor} size={28} /> : <span className="size-7 shrink-0 rounded-full border border-dashed border-black/20" />}
            <div className="min-w-0 flex-1">
                {canEdit ? (
                    <EditableText
                        autoFocus={autoFocus}
                        value={advisor}
                        aria-label="Faculty advisor (optional)"
                        placeholder="Advisor's name"
                        data-hints={hints(["↵", "Save"], ["Esc", "Done"])}
                        onCommit={commit}
                        // left empty without ever saving: just close the line
                        onBlurCapture={(e) => !e.currentTarget.value.trim() && !advisor && onDone()}
                        className="mx-0 block w-full px-0 text-[13.5px] leading-snug font-medium hover:bg-transparent focus:bg-transparent placeholder:font-normal"
                    />
                ) : (
                    <p className="truncate text-[13.5px] leading-snug font-medium">{advisor}</p>
                )}
                <p className="text-[12px] text-muted-foreground">Faculty advisor</p>
            </div>
            <SaveDot state={saveState} />
            {canEdit && advisor && <ClearButton label="Remove advisor" onClick={() => commit("")} />}
        </div>
    );
}

// ---- slots ----

function FilledSlot({ profileId, name, role, warning, onClear }: { profileId?: string; name: string; role: string; warning?: boolean; onClear?: () => void }) {
    return (
        <span className="group flex h-10 w-full items-center gap-2.5 rounded-lg px-2 text-left hover:bg-secondary/70">
            <Avatar name={name} size={28} />
            <span className="min-w-0 flex-1">
                <ProfileLink id={profileId} className="block truncate text-[13.5px] leading-snug font-medium">{name}</ProfileLink>
                <span className={cn("block truncate text-[12px]", warning ? "text-warning" : "text-muted-foreground")}>{role}</span>
            </span>
            {onClear && (
                <ClearButton
                    label={`Clear ${role.toLowerCase()}`}
                    onClick={(e) => {
                        // don't open the picker underneath
                        e.stopPropagation();
                        e.preventDefault();
                        onClear();
                    }}
                />
            )}
        </span>
    );
}

// needed: amber, the SOW can't be marked ready without it
function EmptySlot({ label, needed }: { label: string; needed?: boolean }) {
    return (
        <span className="flex h-10 w-full items-center gap-2.5 rounded-lg px-2 text-left hover:bg-secondary/70">
            <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full border border-dashed", needed ? "border-warning/60 text-warning" : "border-black/20 text-muted-foreground")}>
                {needed && <PlusIcon className="size-3" />}
            </span>
            <span className="min-w-0 flex-1">
                <span className={cn("block truncate text-[13.5px] leading-snug", needed ? "text-warning" : "text-muted-foreground")}>{needed ? "Pick someone" : "Not set yet"}</span>
                <span className="block truncate text-[12px] text-muted-foreground">{label}</span>
            </span>
        </span>
    );
}

// sits inside a picker's trigger, so it's a span (no button in a button) and
// out of the Tab order; the picker itself is how the keyboard changes a slot
function ClearButton({ label, onClick }: { label: string; onClick: (e: React.MouseEvent) => void }) {
    return (
        <span
            role="button"
            tabIndex={-1}
            aria-label={label}
            title={label}
            onClick={onClick}
            onPointerDown={(e) => e.stopPropagation()}
            className="rounded-md p-1 text-muted-foreground/60 opacity-0 transition group-hover:opacity-100 hover:bg-black/[0.06] hover:text-foreground pointer-coarse:opacity-100"
        >
            <XIcon className="size-3.5" />
        </span>
    );
}

// ---- picker ----

type PickerProps = {
    title: string;
    candidates: { id: string; name: string }[];
    trigger: React.ReactNode;
    // the team picker for e-board: choose the role before picking the person
    roles?: boolean;
    defaultRole?: Role;
    onPick: (memberId: string, role: Role) => void;
};

// a searchable list: type to filter, ↑↓ to move, ↵ to pick. The team picker
// stays open after a pick (adding several people is common); the others close
function PersonPicker({ title, candidates, trigger, roles, defaultRole = "analyst", onPick }: PickerProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [active, setActive] = useState(0);
    const [role, setRole] = useState<Role>(defaultRole);
    const shown = candidates.filter((m) => m.name.toLowerCase().includes(query.toLowerCase().trim()));

    function openChange(o: boolean) {
        setOpen(o);
        if (o) {
            setQuery("");
            setActive(0);
            setRole(defaultRole);
        }
    }
    function pick(m: { id: string }) {
        onPick(m.id, role);
        setQuery("");
        setActive(0);
        if (!roles) setOpen(false);
    }

    return (
        <Popover open={open} onOpenChange={openChange}>
            <PopoverTrigger className="block w-full rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                {trigger}
            </PopoverTrigger>
            <PopoverContent align="start" side="left" sideOffset={10} className="w-64 p-0">
                <div className="flex items-center gap-2 border-b border-black/[0.06] px-3">
                    <SearchIcon className="size-3.5 shrink-0 text-muted-foreground" />
                    <input
                        autoFocus
                        value={query}
                        placeholder={title}
                        aria-label={title}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            setActive(0);
                        }}
                        onKeyDown={(e) => {
                            if (e.key === "ArrowDown") {
                                e.preventDefault();
                                setActive((a) => Math.min(a + 1, shown.length - 1));
                            }
                            if (e.key === "ArrowUp") {
                                e.preventDefault();
                                setActive((a) => Math.max(a - 1, 0));
                            }
                            if (e.key === "Enter" && shown[active]) {
                                e.preventDefault();
                                pick(shown[active]);
                            }
                        }}
                        className="h-10 min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-muted-foreground/70"
                    />
                </div>
                {roles && (
                    <div className="flex gap-1 border-b border-black/[0.06] p-1.5 text-[12px]">
                        {(["manager", "analyst"] as const).map((r) => (
                            <button
                                key={r}
                                type="button"
                                onClick={() => setRole(r)}
                                className={cn("flex-1 rounded-md py-1 font-medium transition", role === r ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground")}
                            >
                                as {r === "manager" ? "PM" : "analyst"}
                            </button>
                        ))}
                    </div>
                )}
                <ul role="listbox" aria-label={title} className="max-h-64 overflow-y-auto p-1">
                    {shown.length === 0 && (
                        <li className="px-2.5 py-3 text-center text-[12.5px] text-muted-foreground">{candidates.length ? "No match" : "No one left to pick"}</li>
                    )}
                    {shown.map((m, i) => (
                        <li
                            key={m.id}
                            role="option"
                            aria-selected={i === active}
                            onMouseEnter={() => setActive(i)}
                            onClick={() => pick(m)}
                            className={cn("flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5", i === active && "bg-secondary")}
                        >
                            <Avatar name={m.name} size={24} />
                            <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{m.name}</span>
                        </li>
                    ))}
                </ul>
            </PopoverContent>
        </Popover>
    );
}
