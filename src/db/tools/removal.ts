import { createHash } from "node:crypto";

// Shared by every delete that shows a preview first (milestone, deliverable,
// task): the preview lists what would be deleted and hands out a token; the
// delete collects the list again under its locks and compares tokens

// what needsConfirm and impactToken look at: a milestone's impact, a
// deliverable's (no deliverables under it), a task's (only files)
type Removal = {
    deliverables?: { id: string }[];
    tasks: { taskNo: string }[];
    files: { id: string }[];
};

// a plain draft is only milestones and deliverables; the Undo toast is enough.
// Work under them (tasks, files) needs the typed confirm and a token
export function needsConfirm(impact: Removal) {
    return impact.tasks.length > 0 || impact.files.length > 0;
}

// A fingerprint of what would be deleted: the ids, tagged by kind and sorted
// (the database doesn't promise an order), hashed with sha256. The same rows
// always give the same token; any row added or removed gives a different one.
// Not a secret: it only shows the caller's view of the rows is current
export function impactToken(impact: Removal) {
    const ids = [
        ...(impact.deliverables ?? []).map((d) => `d:${d.id}`),
        ...impact.tasks.map((t) => `t:${t.taskNo}`),
        ...impact.files.map((f) => `f:${f.id}`),
    ].sort();
    return createHash("sha256").update(ids.join("\n")).digest("hex");
}
