"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CheckIcon, ExternalLinkIcon, FileDownIcon, FileTextIcon, UploadIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { markSowReadyAction } from "../../actions/sow/markSowReady";
import { startSignedSowUploadAction } from "../../actions/sow/signedSow/startSignedSowUpload";
import { finishSignedSowUploadAction } from "../../actions/sow/signedSow/finishSignedSowUpload";
import { startProjectAction } from "../../actions/projects/startProject";
import { reopenSowAction } from "../../actions/sow/reopenSow";
import { useSow } from "./context";
import { NOT_READY } from "./checks";
import { errorText } from "./ui";

// where the SOW is in its life, so "Mark ready" isn't a surprise, and the
// buttons for each step once it's that step's turn
export function NextSteps({ onShowChecklist }: { onShowChecklist: () => void }) {
    const { checks, ready, canEdit, canSign, signedFile, started } = useSow();
    const left = checks.filter((c) => !c.done).length;
    const steps = [
        { title: "Fill in the SOW", detail: ready || !left ? "Everything's in" : `${left} ${left === 1 ? "thing" : "things"} left`, done: ready || left === 0 },
        { title: "Mark ready", detail: "Locks the SOW for signing", done: ready },
        { title: "Upload the signed copy", detail: "PDF signed by the PM and the client", done: !!signedFile },
        { title: "Start the project", detail: started ? "The project is ongoing" : "The project moves to ongoing", done: !!started },
    ];
    const current = steps.findIndex((s) => !s.done);

    // the controls under each step, only when it's that step's turn
    const controls = [
        null,
        // a draft: mark it ready. Ready but not signed yet: it can go back to draft here
        canEdit ? <MarkReadyStep left={left} onShowChecklist={onShowChecklist} />
            : ready && !signedFile && canSign && <ReopenStep signed={false} />,
        // until it's signed: the PDF to print and sign, then the upload
        ready && (signedFile ? (
            <>
                <SignedLink name={signedFile.name} url={signedFile.url} />
                {/* once signed, reopening throws the signed copy away */}
                {canSign && <ReopenStep signed />}
            </>
        ) : (
            <div className="flex flex-wrap items-center gap-2">
                <SowPdfLink />
                {canSign && <UploadSigned />}
            </div>
        )),
        signedFile && canSign && <StartProject />,
    ];

    return (
        <ol>
            {steps.map((s, i) => (
                <li key={s.title} className="relative flex gap-3 pb-3.5 last:pb-0">
                    {i < steps.length - 1 && <span aria-hidden className={cn("absolute top-6 bottom-0 left-[9px] w-px", s.done ? "bg-primary/40" : "bg-black/[0.08]")} />}
                    <span
                        aria-hidden
                        className={cn(
                            "relative mt-0.5 flex size-[19px] shrink-0 items-center justify-center rounded-full text-[10.5px] font-semibold",
                            s.done ? "bg-primary text-primary-foreground" : i === current ? "bg-card text-primary ring-[1.5px] ring-primary" : "bg-secondary text-muted-foreground",
                        )}
                    >
                        {s.done ? <CheckIcon className="size-3" strokeWidth={3} /> : i + 1}
                    </span>
                    <div className="min-w-0">
                        <p className={cn("text-[13.5px] leading-snug font-medium", i > current && "text-muted-foreground")}>{s.title}</p>
                        <p className={cn("text-[12px] text-muted-foreground", i === 0 && !s.done && canEdit && "text-warning")}>{s.detail}</p>
                        {controls[i]}
                    </div>
                </li>
            ))}
        </ol>
    );
}

const STEP_BUTTON = "mt-2 inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium transition outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] disabled:opacity-50";
const PRIMARY = "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90";
const QUIET = "bg-black/[0.06] text-muted-foreground hover:bg-black/[0.09]";

// Mark ready: the server checks the SOW is complete and freezes it; on
// success the page re-renders read-only
export function useMarkReady() {
    const { projectId } = useSow();
    const [pending, startTransition] = useTransition();
    function markReady() {
        startTransition(async () => {
            const r = await markSowReadyAction({ projectId });
            if (!r.ok) toast.error((typeof r.res === "string" && NOT_READY[r.res]) || errorText(r.res));
            else toast.success("SOW marked ready");
        });
    }
    return [pending, markReady] as const;
}

// the button under step 2. Not disabled while things are missing: it opens
// the dock's list of what's missing instead of doing nothing
function MarkReadyStep({ left, onShowChecklist }: { left: number; onShowChecklist: () => void }) {
    const [open, setOpen] = useState(false);
    const [pending, markReady] = useMarkReady();
    if (left) {
        return (
            <button type="button" onClick={onShowChecklist} className={cn(STEP_BUTTON, QUIET)}>
                Mark ready
            </button>
        );
    }
    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger disabled={pending} className={cn(STEP_BUTTON, PRIMARY)}>
                {pending ? "Checking…" : "Mark ready"}
            </PopoverTrigger>
            <PopoverContent side="top" align="start" sideOffset={8} className="w-72 p-4">
                <ReadyConfirm
                    cancel="Cancel"
                    onCancel={() => setOpen(false)}
                    onConfirm={() => {
                        setOpen(false);
                        markReady();
                    }}
                />
            </PopoverContent>
        </Popover>
    );
}

export function ReadyConfirm({ cancel, onCancel, onConfirm }: { cancel: string; onCancel: () => void; onConfirm: () => void }) {
    return (
        <>
            <p className="text-[14px] font-semibold">Lock this SOW?</p>
            <p className="mt-1 text-[13px] leading-snug text-muted-foreground">
                Nobody can edit it after this. Next, you&apos;ll upload the copy signed by the PM and the client.
            </p>
            <div className="mt-3.5 flex justify-end gap-2">
                <button type="button" onClick={onCancel} className="h-8 rounded-full px-3 text-[13px] text-muted-foreground hover:bg-secondary hover:text-foreground">
                    {cancel}
                </button>
                <button type="button" autoFocus onClick={onConfirm} className="h-8 rounded-full bg-primary px-4 text-[13px] font-medium text-primary-foreground hover:bg-primary/90">
                    Mark ready
                </button>
            </div>
        </>
    );
}

// step 3: the ready SOW as a PDF, built by the sow/pdf route, in a new tab to
// print or download. A plain <a>, not next/link: Link navigates inside the app
// and prefetches, which is for pages, not a file
function SowPdfLink() {
    const { projectId } = useSow();
    return (
        <a href={`/hub/projects/${projectId}/sow/pdf`} className={cn(STEP_BUTTON, QUIET, "text-foreground")}>
            <FileDownIcon className="size-3.5 shrink-0" />
            SOW PDF
        </a>
    );
}

// step 3: pick the signed PDF, then upload it
function UploadSigned() {
    const { projectId } = useSow();
    const [pending, startTransition] = useTransition();
    const [file, setFile] = useState<File | null>(null);

    function upload(file: File) {
        startTransition(async () => {
            // 1. the server checks the SOW and the file, and returns a Google upload URL
            const start = await startSignedSowUploadAction({ projectId, fileName: file.name, mimeType: file.type, sizeBytes: file.size });
            if (!start.ok) return void toast.error(errorText(start.res));

            // 2. the bytes go straight to Google; this always throws, because Google's reply
            // has no CORS header, so the server asks Google how it went in step 3
            await fetch(start.res, { method: "PUT", body: file }).catch(() => {});

            // 3. the server confirms the upload, saves the file and attaches it to the SOW
            const finish = await finishSignedSowUploadAction({ projectId, uploadUrl: start.res, sizeBytes: file.size });
            if (!finish.ok) return void toast.error(errorText(finish.res));
            setFile(null);
            toast.success("Signed SOW uploaded");
        });
    }

    return (
        <div className="flex flex-wrap items-center gap-2">
            <label className={cn(STEP_BUTTON, QUIET, "max-w-full cursor-pointer has-disabled:cursor-default", !file && "text-foreground")}>
                <input
                    type="file"
                    accept="application/pdf"
                    aria-label="Signed SOW PDF"
                    disabled={pending}
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    className="sr-only"
                />
                <FileTextIcon className="size-3.5 shrink-0" />
                <span className="truncate">{file ? file.name : "Choose PDF"}</span>
            </label>
            {file && (
                <button type="button" disabled={pending} onClick={() => upload(file)} className={cn(STEP_BUTTON, PRIMARY)}>
                    <UploadIcon className="size-3.5" />
                    {pending ? "Uploading…" : "Upload"}
                </button>
            )}
        </div>
    );
}

// steps 2 and 3: back to draft so it can be edited again, after a confirm.
// signed: there's a signed copy, which the server moves to the Drive trash
function ReopenStep({ signed }: { signed: boolean }) {
    const { projectId } = useSow();
    const [open, setOpen] = useState(false);
    const [pending, startTransition] = useTransition();

    function reopen() {
        setOpen(false);
        startTransition(async () => {
            const r = await reopenSowAction({ projectId });
            if (!r.ok) toast.error(errorText(r.res));
            // the page re-renders as an editable draft
            else toast.success("SOW reopened");
        });
    }

    return (
        <Popover open={open} onOpenChange={setOpen}>
            {/* yellow once signed: reopening then throws the signed copy away */}
            <PopoverTrigger
                disabled={pending}
                className={cn(STEP_BUTTON, signed ? "bg-warning/10 text-warning hover:bg-warning/15" : QUIET)}
            >
                {pending ? "Reopening…" : "Reopen"}
            </PopoverTrigger>
            <PopoverContent side="top" align="start" sideOffset={8} className="w-72 p-4">
                <p className="text-[14px] font-semibold">Reopen this SOW?</p>
                <p className="mt-1 text-[13px] leading-snug text-muted-foreground">
                    {signed
                        ? "The signed copy moves to the Drive trash. After your edits, mark it ready and get it signed again."
                        : "It goes back to a draft you can edit. Mark it ready again when you're done."}
                </p>
                <div className="mt-3.5 flex justify-end gap-2">
                    <button type="button" onClick={() => setOpen(false)} className="h-8 rounded-full px-3 text-[13px] text-muted-foreground hover:bg-secondary hover:text-foreground">
                        Cancel
                    </button>
                    <button
                        type="button"
                        autoFocus
                        onClick={reopen}
                        // red when it throws away the signed copy
                        className={cn(
                            "h-8 rounded-full px-4 text-[13px] font-medium",
                            signed ? "bg-destructive text-white hover:bg-destructive/90" : "bg-primary text-primary-foreground hover:bg-primary/90",
                        )}
                    >
                        Reopen
                    </button>
                </div>
            </PopoverContent>
        </Popover>
    );
}

function SignedLink({ name, url }: { name: string; url: string }) {
    return (
        <a href={url} target="_blank" rel="noreferrer" className="group mt-1.5 flex min-w-0 items-center gap-1.5 text-[12.5px] font-medium text-primary">
            <FileTextIcon className="size-3.5 shrink-0" />
            <span className="truncate group-hover:underline">{name}</span>
            <ExternalLinkIcon className="size-3 shrink-0 text-muted-foreground" />
        </a>
    );
}

// step 4: on success the page switches to the ongoing view
function StartProject() {
    const { projectId } = useSow();
    const [pending, startTransition] = useTransition();
    function start() {
        startTransition(async () => {
            const r = await startProjectAction({ projectId });
            if (!r.ok) toast.error(errorText(r.res));
            else toast.success("Project started");
        });
    }
    return (
        <button type="button" disabled={pending} onClick={start} className={cn(STEP_BUTTON, PRIMARY)}>
            {pending ? "Starting…" : "Start project"}
        </button>
    );
}
