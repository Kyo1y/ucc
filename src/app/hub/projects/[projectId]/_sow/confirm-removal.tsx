"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { FIELD } from "@/components/hub/ui";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { errorText, type Result } from "./ui";

// The typed confirm before removing a milestone or deliverable that has work
// under it (tasks, files), which only happens on a reopened SOW. It lists what
// the cascade deletes, and Delete unlocks once the confirmation is typed.
// The remove sends the preview's token: if something changed under it since,
// the server refuses and the list here refreshes for another look

// what the preview actions return, as far as this dialog cares
export type RemovalPreview = {
    deliverables?: { title: string }[]; // a milestone's; a deliverable has none under it
    tasks: { title: string }[];
    files: { name: string }[];
    confirm: boolean; // tasks or files under it: this dialog, not the Undo toast
    token: string;
};
export type PreviewResult = { ok: true; res: RemovalPreview } | { ok: false; res: unknown };

export type RemovalTarget = {
    kind: "milestone" | "deliverable" | "task";
    title: string;
    preview: RemovalPreview;
    refresh: () => Promise<PreviewResult>;
    remove: (token: string) => Promise<Result>;
};

export function ConfirmRemoval({ target, onClose }: { target: RemovalTarget | null; onClose: () => void }) {
    return (
        <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="gap-5 rounded-2xl p-6 shadow-2xl ring-black/10 sm:max-w-md">
                {/* keyed so each removal starts with an empty field */}
                {target && <Body key={`${target.kind}-${target.title}-${target.preview.token}`} target={target} onClose={onClose} />}
            </DialogContent>
        </Dialog>
    );
}

function Body({ target, onClose }: { target: RemovalTarget; onClose: () => void }) {
    const [preview, setPreview] = useState(target.preview);
    const [typed, setTyped] = useState("");
    // the server said the list changed; it's been refreshed and needs a new look
    const [changed, setChanged] = useState(false);
    const [pending, startTransition] = useTransition();

    const phrase = target.kind === "task" ? "delete task" : `delete ${target.title}`.trim();
    const matches = typed.trim() === phrase;

    function confirm() {
        startTransition(async () => {
            const r = await target.remove(preview.token);
            if (r.ok) {
                toast.success(`${target.title || "Untitled"} deleted`);
                return onClose();
            }
            if (r.res !== "impact_changed") return void toast.error(errorText(r.res));

            // something was added or removed under it: show the new list, type again
            const fresh = await target.refresh();
            if (!fresh.ok) {
                toast.error(errorText(fresh.res));
                return onClose();
            }
            setPreview(fresh.res);
            setTyped("");
            setChanged(true);
        });
    }

    const groups = [
        { label: "deliverable", names: (preview.deliverables ?? []).map((d) => d.title) },
        { label: "task", names: preview.tasks.map((t) => t.title) },
        { label: "file", names: preview.files.map((f) => f.name) },
    ].filter((g) => g.names.length > 0);

    return (
        <form
            className="grid min-w-0 gap-5 wrap-anywhere"
            onSubmit={(e) => {
                e.preventDefault();
                if (matches && !pending) confirm();
            }}
        >
            <DialogHeader className="gap-1.5">
                <DialogTitle className="text-[18px] font-semibold tracking-tight">
                    Delete {target.kind} “{target.title || "Untitled"}”?
                </DialogTitle>
                <DialogDescription className="text-[13.5px]">
                    This can&apos;t be undone. It also deletes everything below; uploaded files go to the Drive trash.
                </DialogDescription>
            </DialogHeader>

            {changed && (
                <p role="alert" className="rounded-lg bg-warning/10 px-3 py-2 text-[13px] text-warning">
                    Something was added or removed under it since you opened this. Check the list again.
                </p>
            )}

            <div className="grid max-h-56 min-w-0 gap-3 overflow-y-auto rounded-xl bg-secondary px-3.5 py-3">
                {groups.map((g) => (
                    <div key={g.label} className="min-w-0">
                        <p className="text-[12px] font-medium text-muted-foreground">
                            {g.names.length} {g.names.length === 1 ? g.label : `${g.label}s`}
                        </p>
                        <ul className="mt-1 grid gap-0.5 text-[13.5px]">
                            {g.names.map((name, i) => <li key={i} className="truncate">{name || "Untitled"}</li>)}
                        </ul>
                    </div>
                ))}
            </div>

            <label className="grid gap-2">
                <span className="text-[13px] text-muted-foreground">
                    Type <span className="font-medium text-foreground">{phrase}</span> to confirm
                </span>
                <Input
                    autoFocus
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    disabled={pending}
                    autoComplete="off"
                    spellCheck={false}
                    className={FIELD}
                />
            </label>

            <div className="flex justify-end gap-2">
                <button type="button" onClick={onClose} className="h-9 rounded-full px-4 text-[13.5px] text-muted-foreground hover:bg-secondary hover:text-foreground">
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={!matches || pending}
                    className="h-9 rounded-full bg-destructive px-4 text-[13.5px] font-medium text-white hover:bg-destructive/90 disabled:opacity-40"
                >
                    {pending ? "Deleting…" : "Delete"}
                </button>
            </div>
        </form>
    );
}
