"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CheckIcon, EllipsisVerticalIcon, FolderIcon, RotateCcwIcon, UserMinusIcon, type LucideIcon } from "lucide-react";
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel,
    DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { changeMemberRoleAction, removeInviteAction, setMemberDisabledAction } from "../members/actions/manageMember";
import type { Person } from "./people-list";

type Role = Person["role"];
const ROLES: { value: Role; label: string }[] = [
    { value: "member", label: "Member" },
    { value: "eboard", label: "E-board" },
    { value: "alumni", label: "Alumni" },
];
// "Ada Lovelace is now on the e-board"
const ROLE_DONE: Record<Role, string> = {
    member: "is now a member",
    eboard: "is now on the e-board",
    alumni: "is now listed as alumni",
};

// the actions' refusals, in words
const ERRORS: Record<string, string> = {
    unauthorized: "Only e-board members can do that.",
    self: "You can't change your own access.",
    member_not_found: "This person couldn't be found. Try reloading the page.",
    member_disabled: "Enable them before changing their role.",
    role_invalid: "Pick a role from the list.",
    not_invited: "They've already signed in, so there's no invite to remove. Disable them instead.",
    member_on_project: "They're already on a project. Take them off it before removing the invite.",
};

// what needs a second look before it happens
type Confirm =
    | { kind: "disable" }
    | { kind: "remove" }
    // e-board don't work on projects, so this takes them off the ones listed
    | { kind: "promote"; projects: string[] };

const SECONDARY = "inline-flex h-10 items-center justify-center rounded-full bg-secondary px-5 text-[14px] font-medium transition hover:bg-black/[0.08]";
const DANGER = "inline-flex h-10 items-center justify-center rounded-full bg-destructive px-5 text-[14px] font-medium text-white shadow-sm transition hover:bg-destructive/90 disabled:opacity-40";
const PRIMARY = "inline-flex h-10 items-center justify-center rounded-full bg-primary px-5 text-[14px] font-medium text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:opacity-40";

// e-board only, on everyone's card but their own; the actions check both again
export function PersonMenu({ person: p }: { person: Person }) {
    const [confirm, setConfirm] = useState<Confirm | null>(null);
    const [pending, startTransition] = useTransition();
    const first = p.name.trim().split(/\s+/)[0];
    const projects = [...new Set([...p.leads, ...p.analystOn])];
    // becoming e-board takes them off their projects, so that pick opens a confirm first
    const asksFirst = (role: Role) => role === "eboard" && projects.length > 0;

    function run(action: () => Promise<{ ok: boolean; res: unknown }>, done: string) {
        startTransition(async () => {
            const result = await action();
            if (result.ok) {
                toast(done);
                setConfirm(null);
                return;
            }
            toast(typeof result.res === "string" ? ERRORS[result.res] ?? "Something went wrong." : "Something went wrong.");
        });
    }

    function changeRole(role: Role) {
        if (role === p.role) return;
        run(() => changeMemberRoleAction({ memberId: p.id, role }), `${p.name} ${ROLE_DONE[role]}`);
    }

    function pickRole(role: Role) {
        if (asksFirst(role)) {
            setConfirm({ kind: "promote", projects });
            return;
        }
        changeRole(role);
    }

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger
                    aria-label={`Manage ${p.name}`}
                    disabled={pending}
                    className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-2 text-muted-foreground transition hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                >
                    <EllipsisVerticalIcon className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                    {!p.disabled && (
                        <>
                            <DropdownMenuGroup>
                                <DropdownMenuLabel>Role</DropdownMenuLabel>
                                <DropdownMenuRadioGroup value={p.role} onValueChange={(v) => pickRole(v as Role)}>
                                    {ROLES.map((r) => (
                                        <DropdownMenuRadioItem key={r.value} value={r.value} closeOnClick={!asksFirst(r.value)} className="px-2.5 py-2 text-[14px]">
                                            {r.label}
                                        </DropdownMenuRadioItem>
                                    ))}
                                </DropdownMenuRadioGroup>
                            </DropdownMenuGroup>
                            <DropdownMenuSeparator />
                        </>
                    )}
                    {p.invited && (
                        <DropdownMenuItem variant="destructive" onClick={() => setConfirm({ kind: "remove" })}>
                            Remove invite
                        </DropdownMenuItem>
                    )}
                    {p.disabled ? (
                        <DropdownMenuItem onClick={() => run(() => setMemberDisabledAction({ memberId: p.id, disabled: false }), `${p.name} can sign in again`)}>
                            Enable
                        </DropdownMenuItem>
                    ) : (
                        <DropdownMenuItem variant="destructive" onClick={() => setConfirm({ kind: "disable" })}>
                            Disable
                        </DropdownMenuItem>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>

            <Dialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
                <DialogContent className="gap-6 rounded-2xl p-6 shadow-2xl ring-black/10 sm:max-w-md">
                    {confirm?.kind === "disable" && (
                        <ConfirmBody
                            title={`Disable ${p.name}?`}
                            lead={`${first} will be signed out and can't sign in until you enable them again.`}
                            details={<>
                                <Detail icon={CheckIcon}>Their projects and history stay as they are</Detail>
                                <Detail icon={RotateCcwIcon}>You can enable them again from the Disabled tab</Detail>
                            </>}
                            action="Disable"
                            danger
                            pending={pending}
                            onCancel={() => setConfirm(null)}
                            onConfirm={() => run(() => setMemberDisabledAction({ memberId: p.id, disabled: true }), `${p.name} was disabled`)}
                        />
                    )}
                    {confirm?.kind === "remove" && (
                        <ConfirmBody
                            title={`Remove ${first}'s invite?`}
                            lead={`${p.email} won't be able to sign in, and ${first} leaves the People list.`}
                            details={<>
                                <Detail icon={CheckIcon}>They never signed in, so nothing else is lost</Detail>
                                <Detail icon={RotateCcwIcon}>You can add them again any time</Detail>
                            </>}
                            action="Remove invite"
                            danger
                            pending={pending}
                            onCancel={() => setConfirm(null)}
                            onConfirm={() => run(() => removeInviteAction({ memberId: p.id }), `${p.name}'s invite was removed`)}
                        />
                    )}
                    {confirm?.kind === "promote" && (
                        <ConfirmBody
                            title={`Make ${first} e-board?`}
                            lead={`E-board members don't work on projects, so ${first} will leave ${confirm.projects.length === 1 ? "this project" : `these ${confirm.projects.length} projects`}:`}
                            details={<>
                                <ul className="flex flex-wrap gap-1.5">
                                    {confirm.projects.map((name) => (
                                        <li key={name} className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[13px] font-medium shadow-xs ring-1 ring-black/5">
                                            <FolderIcon aria-hidden className="size-3.5 text-muted-foreground" /> {name}
                                        </li>
                                    ))}
                                </ul>
                                <Detail icon={CheckIcon}>Tasks they finished stay on their record</Detail>
                                <Detail icon={UserMinusIcon}>Their unfinished tasks become unassigned</Detail>
                            </>}
                            action="Make e-board"
                            pending={pending}
                            onCancel={() => setConfirm(null)}
                            onConfirm={() => changeRole("eboard")}
                        />
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}

// a confirm reads in two levels: one plain sentence saying what happens, then the
// details in a quiet box, a line each
function ConfirmBody({ title, lead, details, action, danger, pending, onCancel, onConfirm }: {
    title: string;
    lead: string;
    details: React.ReactNode;
    action: string;
    danger?: boolean;
    pending: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}) {
    return (
        <>
            <DialogHeader className="gap-1.5">
                <DialogTitle className="text-[22px] font-semibold tracking-tight">{title}</DialogTitle>
                <DialogDescription className="text-[15px] leading-relaxed text-foreground/80">{lead}</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-2.5 rounded-xl bg-secondary/70 p-4">{details}</div>
            <div className="flex justify-end gap-2">
                <button type="button" onClick={onCancel} className={SECONDARY}>Cancel</button>
                <button type="button" onClick={onConfirm} disabled={pending} className={danger ? DANGER : PRIMARY}>
                    {pending ? "Working…" : action}
                </button>
            </div>
        </>
    );
}

function Detail({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
    return (
        <p className="flex items-start gap-2.5 text-[14px] leading-snug">
            <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            {children}
        </p>
    );
}
