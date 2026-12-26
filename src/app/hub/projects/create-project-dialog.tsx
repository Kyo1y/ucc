"use client";

import { useActionState, useState } from "react";
import { toast } from "sonner";
import { PlusIcon } from "lucide-react";
import { FIELD, PrimaryButton } from "@/components/hub/ui";
import {
    Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createProjectAction, type CreateProjectState } from "./actions/projects/createProject";

const MESSAGES = {
    unauthorized: "Only e-board members can create projects.",
    client_not_found: "That client no longer exists.",
} as const;

const LABEL = "text-[13px] font-medium text-muted-foreground";

type Props = { clients: { id: string; name: string }[] };

export function CreateProjectDialog({ clients }: Props) {
    const [open, setOpen] = useState(false);
    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<PrimaryButton />}>
                <PlusIcon className="size-4" /> New project
            </DialogTrigger>
            <DialogContent className="gap-6 rounded-2xl p-6 shadow-2xl ring-black/10 sm:max-w-md">
                <DialogHeader className="gap-1.5">
                    <DialogTitle className="text-[22px] font-semibold tracking-tight">New project</DialogTitle>
                    <DialogDescription className="text-[14px]">New projects start as open, with an empty SOW draft.</DialogDescription>
                </DialogHeader>
                <CreateProjectForm clients={clients} onCreated={() => setOpen(false)} />
            </DialogContent>
        </Dialog>
    );
}

// lives inside DialogContent, which unmounts when the dialog closes,
// so each opening starts with fresh action state. Once the project is
// created the dialog closes and a toast says so
function CreateProjectForm({ clients, onCreated }: Props & { onCreated: () => void }) {
    const [state, formAction, pending] = useActionState(async (prev: CreateProjectState, formData: FormData) => {
        const result = await createProjectAction(prev, formData);
        if (result?.ok) {
            toast("Project created");
            onCreated();
        }
        return result;
    }, null);

    const failed = state?.ok === false;
    const message = failed && typeof state.res === "string" ? MESSAGES[state.res] : null;
    const fieldErrors = failed && typeof state.res === "object" ? state.res : {};
    const values = failed ? state.values : null;

    return (
        <form action={formAction} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
                <Label htmlFor="clientId" className={LABEL}>Client</Label>
                <Select key={values?.clientId ?? ""} name="clientId" defaultValue={values?.clientId || null} items={clients.map((c) => ({ value: c.id, label: c.name }))} disabled={clients.length === 0}>
                    <SelectTrigger id="clientId" className={`w-full ${FIELD} data-[size=default]:h-11`} aria-invalid={!!fieldErrors.clientId}>
                        <SelectValue placeholder={clients.length ? "Pick a client" : "No clients yet"} />
                    </SelectTrigger>
                    <SelectContent>
                        {clients.map((c) => (
                            <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                {fieldErrors.clientId && <p className="text-sm text-destructive">{fieldErrors.clientId[0]}</p>}
            </div>
            <div className="flex flex-col gap-1.5">
                <Label htmlFor="name" className={LABEL}>Name</Label>
                <Input id="name" name="name" className={FIELD} defaultValue={values?.name ?? ""} aria-invalid={!!fieldErrors.name} />
                {fieldErrors.name && <p className="text-sm text-destructive">{fieldErrors.name[0]}</p>}
            </div>
            <div className="flex flex-col gap-1.5">
                <Label htmlFor="description" className={LABEL}>Description</Label>
                <Textarea id="description" name="description" className={`${FIELD} h-auto min-h-24 py-3`} defaultValue={values?.description ?? ""} />
            </div>
            <div className="flex flex-col gap-1.5">
                <Label htmlFor="termId" className={LABEL}>Term</Label>
                <Input id="termId" name="termId" className={FIELD} defaultValue={values?.termId ?? ""} placeholder="WI27" aria-invalid={!!fieldErrors.termId} />
                {fieldErrors.termId && <p className="text-sm text-destructive">{fieldErrors.termId[0]}</p>}
            </div>
            {message && <p className="text-sm text-destructive">{message}</p>}
            <PrimaryButton type="submit" className="mt-2 w-full" disabled={pending}>
                {pending ? "Creating…" : "Create project"}
            </PrimaryButton>
        </form>
    );
}
