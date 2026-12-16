"use client";

import { useActionState } from "react";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createProjectAction } from "./actions/createProject";

const MESSAGES = {
    unauthorized: "Only e-board members can create projects.",
    client_not_found: "That client no longer exists.",
} as const;

type Props = { clients: { id: string; name: string }[] };

export function CreateProjectDialog({ clients }: Props) {
    return (
        <Dialog>
            <DialogTrigger render={<Button />}>
                <PlusIcon /> Project
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>New project</DialogTitle>
                    <DialogDescription>New projects start as open.</DialogDescription>
                </DialogHeader>
                <CreateProjectForm clients={clients} />
            </DialogContent>
        </Dialog>
    );
}

// lives inside DialogContent, which unmounts when the dialog closes,
// so each opening starts with fresh action state
function CreateProjectForm({ clients }: Props) {
    const [state, formAction, pending] = useActionState(createProjectAction, null);

    const failed = state?.ok === false;
    const message = failed && typeof state.res === "string" ? MESSAGES[state.res] : null;
    const fieldErrors = failed && typeof state.res === "object" ? state.res : {};
    const values = failed ? state.values : null;

    return (
        <form action={formAction} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
                <Label htmlFor="clientId">Client</Label>
                <Select key={values?.clientId ?? ""} name="clientId" defaultValue={values?.clientId || null} items={clients.map((c) => ({ value: c.id, label: c.name }))}>
                    <SelectTrigger id="clientId" className="w-full" aria-invalid={!!fieldErrors.clientId}>
                        <SelectValue placeholder="Pick a client" />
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
                <Label htmlFor="name">Name</Label>
                <Input id="name" name="name" defaultValue={values?.name ?? ""} aria-invalid={!!fieldErrors.name} />
                {fieldErrors.name && <p className="text-sm text-destructive">{fieldErrors.name[0]}</p>}
            </div>
            <div className="flex flex-col gap-1.5">
                <Label htmlFor="description">Description</Label>
                <Textarea id="description" name="description" defaultValue={values?.description ?? ""} />
            </div>
            <div className="flex flex-col gap-1.5">
                <Label htmlFor="termId">Term</Label>
                <Input id="termId" name="termId" defaultValue={values?.termId ?? ""} placeholder="WI27" aria-invalid={!!fieldErrors.termId} />
                {fieldErrors.termId && <p className="text-sm text-destructive">{fieldErrors.termId[0]}</p>}
            </div>
            {message && <p className="text-sm text-destructive">{message}</p>}
            {state?.ok && <p className="text-sm">Project created.</p>}
            <DialogFooter>
                <Button type="submit" disabled={pending}>{pending ? "Creating…" : "Create"}</Button>
            </DialogFooter>
        </form>
    );
}
