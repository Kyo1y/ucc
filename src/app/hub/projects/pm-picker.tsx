"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/brand";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { assignToProjectAction } from "./actions/projectMembers/assignToProject";
import { useSave } from "./[projectId]/_sow/ui";

// a member who can lead a project, and how many active projects they're on already
export type Candidate = { id: string; name: string; load: number };

// an open project nobody leads: a dashed ring where the PM's face goes, and a
// searchable member list under it. Enter picks the first match
export function PmPicker({ projectId, candidates, labelClassName }: { projectId: string; candidates: Candidate[]; labelClassName?: string }) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [state, save] = useSave();
    const shown = candidates.filter((m) => m.name.toLowerCase().includes(query.trim().toLowerCase()));

    function pick(m: Candidate) {
        setOpen(false);
        save(() => assignToProjectAction({ projectId, memberId: m.id, projectRole: "manager" }), {
            onSaved: () => toast(`${m.name} is now the project manager`),
        });
    }

    return (
        <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o) setQuery(""); }}>
            {/* z-10: above the row's link, which covers the row */}
            <PopoverTrigger
                disabled={state === "pending"}
                className="group/pm relative z-10 inline-flex items-center gap-1.5 rounded-full text-left whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
                <span className="size-5 shrink-0 rounded-full border border-dashed border-black/40 transition group-hover/pm:border-primary" />
                <span className={cn("text-foreground/70 underline-offset-4 group-hover/pm:text-foreground group-hover/pm:underline", labelClassName)}>
                    {state === "pending" ? "Saving…" : "Pick a PM"}
                </span>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64">
                <input
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" && shown[0]) {
                            e.preventDefault();
                            pick(shown[0]);
                        }
                    }}
                    placeholder="Search members"
                    aria-label="Search members"
                    className="mb-1 h-9 w-full rounded-lg bg-secondary px-3 text-[13px] outline-none placeholder:text-muted-foreground focus:bg-white focus:ring-1 focus:ring-primary"
                />
                <div className="max-h-64 overflow-y-auto">
                    {shown.map((m) => (
                        <button
                            key={m.id}
                            type="button"
                            onClick={() => pick(m)}
                            className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[14px] transition hover:bg-secondary focus-visible:bg-secondary focus-visible:outline-none"
                        >
                            <Avatar name={m.name} size={24} />
                            <span className="min-w-0 flex-1 truncate">{m.name}</span>
                            <span className="text-[12px] text-muted-foreground">{m.load} {m.load === 1 ? "project" : "projects"}</span>
                        </button>
                    ))}
                    {shown.length === 0 && (
                        <p className="px-2 py-1.5 text-[13px] text-muted-foreground">{candidates.length ? "No one by that name" : "No members to pick"}</p>
                    )}
                </div>
            </PopoverContent>
        </Popover>
    );
}
