"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { PlusIcon } from "lucide-react";
import { FIELD, PrimaryButton } from "@/components/hub/ui";
import {
    Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { InviteFallback } from "@/components/hub/invite-fallback";
import { inviteMemberAction, type InviteMemberInput } from "../members/actions/inviteMember";

const LABEL = "text-[13px] font-medium text-muted-foreground";

type Role = InviteMemberInput["role"];
const ROLES: { value: Role; label: string }[] = [
    { value: "member", label: "Member" },
    { value: "eboard", label: "E-board" },
    { value: "alumni", label: "Alumni" },
];

// the action's codes, in words
const FIELD_ERRORS: Record<string, string> = {
    name_required: "Add their name",
    email_invalid: "Enter a valid email address",
    email_taken: "Someone with this email is already in UCC",
    role_invalid: "Pick a role from the list",
};

// e-board only: the page doesn't render it for anyone else, and the action checks again.
// inviterName signs the fallback draft if the invite email doesn't go out
export function AddPersonDialog({ inviterName }: { inviterName: string }) {
    const [open, setOpen] = useState(false);
    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<PrimaryButton />}>
                <PlusIcon className="size-4" /> Add people
            </DialogTrigger>
            <DialogContent className="gap-6 rounded-2xl p-6 shadow-2xl ring-black/10 sm:max-w-md">
                <DialogHeader className="gap-1.5">
                    <DialogTitle className="text-[22px] font-semibold tracking-tight">Add a person</DialogTitle>
                    <DialogDescription className="text-[14px]">
                        They&apos;ll get an email invite and show as invited until they first sign in.
                    </DialogDescription>
                </DialogHeader>
                <AddPersonForm inviterName={inviterName} onDone={() => setOpen(false)} />
            </DialogContent>
        </Dialog>
    );
}

// lives inside DialogContent, which unmounts on close, so each opening starts fresh
function AddPersonForm({ inviterName, onDone }: { inviterName: string; onDone: () => void }) {
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [role, setRole] = useState<Role>("member");
    const [errors, setErrors] = useState<Partial<Record<"name" | "email" | "role", string>>>({});
    const [pending, startTransition] = useTransition();
    // saved, but the email didn't go out: the form gives way to the fallback
    const [unsent, setUnsent] = useState(false);

    function submit(e: React.FormEvent) {
        e.preventDefault();
        startTransition(async () => {
            const result = await inviteMemberAction({ name, email, role });
            if (result.ok && result.res.emailSent) {
                toast(`${name.trim()} was added and invited`);
                onDone();
                return;
            }
            if (result.ok) {
                setUnsent(true);
                return;
            }
            if (result.res === "unauthorized") {
                toast("Only e-board members can add people.");
                return;
            }
            if (result.res === "email_taken") {
                setErrors({ email: FIELD_ERRORS.email_taken });
                return;
            }
            const res = result.res;
            const word = (codes?: string[]) => (codes?.[0] ? FIELD_ERRORS[codes[0]] ?? codes[0] : undefined);
            setErrors({ name: word(res.name), email: word(res.email), role: word(res.role) });
        });
    }

    if (unsent) {
        return (
            <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-1.5 text-[14px]">
                    <p className="font-medium">{name.trim()} was added, but the invite email didn&apos;t send.</p>
                    <p className="text-muted-foreground">
                        Send it from your own email instead. This opens a filled-in draft; you just press Send.
                    </p>
                </div>
                <InviteFallback name={name.trim()} email={email.trim().toLowerCase()} invitedBy={inviterName} />
                <button
                    type="button"
                    onClick={onDone}
                    className="inline-flex h-10 items-center justify-center rounded-full bg-secondary px-5 text-[14px] font-medium transition hover:bg-black/[0.08]"
                >
                    Done
                </button>
            </div>
        );
    }

    return (
        <form onSubmit={submit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
                <Label htmlFor="person-name" className={LABEL}>Name</Label>
                <Input
                    id="person-name"
                    className={FIELD}
                    value={name}
                    onChange={(e) => {
                        setName(e.target.value);
                        setErrors((er) => ({ ...er, name: undefined }));
                    }}
                    placeholder="Ada Lovelace"
                    autoComplete="off"
                    aria-invalid={!!errors.name}
                    aria-describedby={errors.name ? "person-name-error" : undefined}
                />
                {errors.name && <p id="person-name-error" className="text-[13px] text-destructive">{errors.name}</p>}
            </div>
            <div className="flex flex-col gap-1.5">
                <Label htmlFor="person-email" className={LABEL}>Email</Label>
                <Input
                    id="person-email"
                    type="email"
                    className={FIELD}
                    value={email}
                    onChange={(e) => {
                        setEmail(e.target.value);
                        setErrors((er) => ({ ...er, email: undefined }));
                    }}
                    placeholder="lovelaca@union.edu"
                    autoComplete="off"
                    aria-invalid={!!errors.email}
                    aria-describedby={errors.email ? "person-email-error" : "person-email-hint"}
                />
                {errors.email
                    ? <p id="person-email-error" className="text-[13px] text-destructive">{errors.email}</p>
                    : <p id="person-email-hint" className="text-[13px] text-muted-foreground">They&apos;ll sign in with the Google account for this address.</p>}
            </div>
            <div className="flex flex-col gap-1.5">
                <Label htmlFor="person-role" className={LABEL}>Role</Label>
                <Select items={ROLES} value={role} onValueChange={(v) => v && setRole(v as Role)}>
                    <SelectTrigger id="person-role" className={`w-full ${FIELD} data-[size=default]:h-11`} aria-invalid={!!errors.role}>
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {ROLES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                    </SelectContent>
                </Select>
                {errors.role && <p className="text-[13px] text-destructive">{errors.role}</p>}
            </div>
            <PrimaryButton type="submit" disabled={pending} className="mt-2 w-full">
                {pending ? "Adding…" : "Add and send invite"}
            </PrimaryButton>
        </form>
    );
}
