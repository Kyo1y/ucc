"use client";

import { useState } from "react";
import { PlusIcon, UploadIcon } from "lucide-react";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { addProjectLinkAction, startProjectUploadAction, finishProjectUploadAction, type ProjectFileTarget } from "../../actions/files/projectFiles";
import { useSave } from "../_sow/ui";

export function AddFile({ target, label = "Add file", className }: { target: ProjectFileTarget; label?: string; className?: string }) {
    const [open, setOpen] = useState(false);
    const [name, setName] = useState("");
    const [url, setUrl] = useState("");
    const [state, save] = useSave();
    const pending = state === "pending";

    function done() {
        setOpen(false);
        setName("");
        setUrl("");
        toast.success("File added");
    }

    function upload(file: File) {
        const sizeBytes = file.size;
        void save(async () => {
            const start = await startProjectUploadAction({ target, fileName: file.name, mimeType: file.type || "application/octet-stream", sizeBytes });
            if (!start.ok) return start;
            // Google doesn't expose the response to the browser. Finish checks the upload with Drive.
            await fetch(start.res, { method: "PUT", body: file }).catch(() => {});
            return finishProjectUploadAction({ target, uploadUrl: start.res, sizeBytes });
        }, { onSaved: done });
    }

    return (
        <Popover open={open} onOpenChange={(next) => !pending && setOpen(next)}>
            <PopoverTrigger title={label} aria-label={label} className={cn("inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[13px] text-muted-foreground ring-1 ring-black/[0.08] ring-inset transition hover:bg-secondary hover:text-foreground", className)}>
                <PlusIcon className="size-3.5" /> <span>{label}</span>
            </PopoverTrigger>
            <PopoverContent className="w-72 space-y-3 p-3">
                <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-secondary px-3 py-2 text-[13px] font-medium">
                    <UploadIcon className="size-4" />
                    {pending ? "Saving…" : "Choose a file"}
                    <input type="file" aria-label="Upload a file" disabled={pending} className="sr-only" onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) upload(file);
                    }} />
                </label>
                <form className="space-y-2 border-t border-black/[0.06] pt-3" onSubmit={(e) => {
                    e.preventDefault();
                    void save(() => addProjectLinkAction({ target, name, url }), { onSaved: done });
                }}>
                    <p className="text-[12px] font-medium text-muted-foreground">Or paste a link</p>
                    <input value={url} type="url" required aria-label="Link URL" placeholder="https://example.com" onChange={(e) => setUrl(e.target.value)} className="field h-9 w-full rounded-lg text-[13px]" disabled={pending} />
                    <input value={name} required aria-label="Link name" placeholder="Link name" onChange={(e) => setName(e.target.value)} className="field h-9 w-full rounded-lg text-[13px]" disabled={pending} />
                    <button type="submit" disabled={pending || !name.trim() || !url.trim()} className="rounded-lg bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-foreground disabled:opacity-40">
                        Add link
                    </button>
                </form>
            </PopoverContent>
        </Popover>
    );
}
