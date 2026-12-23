"use client";

import Link from "next/link";
import { useState } from "react";
import { SearchIcon } from "lucide-react";
import { Avatar, Pill } from "@/components/brand";
import { leavingPeople } from "@/components/hub/back-to-people";
import { Empty } from "@/components/hub/ui";
import { cn } from "@/lib/utils";
import { PersonMenu } from "./person-menu";

export type Person = {
    id: string;
    name: string;
    email: string;
    role: "member" | "eboard" | "alumni";
    // hasn't signed in yet
    invited: boolean;
    // can't sign in; only the e-board is sent these, for the Disabled tab
    disabled: boolean;
    majors: string[];
    classYear: number | null;
    // names of the open or ongoing projects they lead / are an analyst on
    leads: string[];
    analystOn: string[];
};

// "All members" includes alumni; they also get a tab of their own
const FILTERS = [
    { id: "all", label: "All members", test: () => true },
    { id: "eboard", label: "E-board", test: (p: Person) => p.role === "eboard" },
    { id: "pms", label: "Current PMs", test: (p: Person) => p.leads.length > 0 },
    { id: "analysts", label: "Current analysts", test: (p: Person) => p.analystOn.length > 0 },
    { id: "alumni", label: "Alumni", test: (p: Person) => p.role === "alumni" },
    // e-board only: the page sends disabled people to no one else
    { id: "disabled", label: "Disabled", test: () => true },
] as const;

type FilterId = (typeof FILTERS)[number]["id"];

// Everyone in UCC as cards that open their profile. The filter lives in state, not
// the URL, so a reload starts back at All members. managerId: the signed-in e-board
// member, who gets a menu on every other card; null for everyone else
export function PeopleList({ people, managerId }: { people: Person[]; managerId: string | null }) {
    const [filter, setFilter] = useState<FilterId>("all");
    const [query, setQuery] = useState("");

    // disabled people only show in their own tab, and the tab only if there's anyone in it
    const listed = people.filter((p) => !p.disabled);
    const disabled = people.filter((p) => p.disabled);
    const filters = FILTERS.filter((f) => f.id !== "disabled" || disabled.length > 0);
    const pool = (id: FilterId) => (id === "disabled" ? disabled : listed);
    // the last disabled person was enabled while their tab was open
    const current = filters.some((f) => f.id === filter) ? filter : "all";

    const test = FILTERS.find((f) => f.id === current)!.test;
    const term = query.trim().toLowerCase();
    const shown = pool(current)
        .filter(test)
        .filter((p) => !term || [p.name, p.email, ...p.majors].some((s) => s.toLowerCase().includes(term)));

    return (
        <>
            <div className="reveal mb-5 flex flex-wrap items-center gap-3">
                <label className="relative min-w-60 flex-1">
                    <SearchIcon className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search by name, major or email"
                        aria-label="Search people"
                        className="h-11 w-full rounded-xl bg-secondary pr-3.5 pl-10 text-[15px] outline-none placeholder:text-muted-foreground focus:bg-white focus:ring-1 focus:ring-primary"
                    />
                </label>
                {/* one row that scrolls sideways when it doesn't fit, instead of wrapping inside the pill */}
                <div role="group" aria-label="Filter people" className="flex max-w-full overflow-x-auto rounded-full bg-secondary p-1 text-[13px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {filters.map((f) => (
                        <button
                            key={f.id}
                            type="button"
                            aria-pressed={current === f.id}
                            onClick={() => setFilter(f.id)}
                            className={cn(
                                "shrink-0 rounded-full px-3.5 py-1.5 font-medium whitespace-nowrap text-muted-foreground transition hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none",
                                current === f.id && "bg-white text-foreground shadow-sm",
                            )}
                        >
                            {f.label}
                            <span className="ml-1.5 text-muted-foreground tabular-nums">{pool(f.id).filter(f.test).length}</span>
                        </button>
                    ))}
                </div>
            </div>

            {shown.length ? (
                <ul className="reveal grid gap-3 sm:grid-cols-2">
                    {shown.map((p) => <PersonCard key={p.id} person={p} manage={managerId !== null && p.id !== managerId} />)}
                </ul>
            ) : (
                <Empty>{term ? `No one matches “${query.trim()}”.` : "No one here yet."}</Empty>
            )}
        </>
    );
}

function PersonCard({ person: p, manage }: { person: Person; manage: boolean }) {
    // "Economics and Mathematics · ’27"
    const study = [p.majors.join(" and "), p.classYear && `’${String(p.classYear).slice(2)}`].filter(Boolean).join(" · ");
    const work = [
        p.leads.length > 0 && `PM · ${p.leads.join(", ")}`,
        p.analystOn.length > 0 && `Analyst · ${p.analystOn.join(", ")}`,
    ].filter(Boolean).join("  ·  ");

    const body = (
        <>
            <Avatar name={p.name} size={44} />
            <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2">
                    <span className="truncate text-[15px] font-medium">{p.name}</span>
                    {p.role === "eboard" && <Pill tone="accent">E-board</Pill>}
                    {p.role === "alumni" && <Pill tone="gold">Alumni</Pill>}
                    {p.invited && <Pill>Invited</Pill>}
                    {p.disabled && <Pill>Disabled</Pill>}
                </p>
                <p className="truncate text-[13px] text-muted-foreground">{study || p.email}</p>
                {work && <p className="mt-0.5 truncate text-[13px]" title={work}>{work}</p>}
            </div>
        </>
    );
    // room on the right for the menu button, which sits beside the link, not inside it
    const card = cn("surface flex h-full items-center gap-3.5 p-4", manage && "pr-14");

    return (
        <li className="relative">
            {p.disabled ? (
                // a disabled person's profile isn't shown to anyone, so the card doesn't link
                <div className={cn(card, "opacity-70")}>{body}</div>
            ) : (
                <Link
                    // from: the profile shows a way back here
                    href={`/hub/members/${p.id}?from=people`}
                    onClick={leavingPeople}
                    className={cn(card, "transition outline-none hover:shadow-md focus-visible:ring-2 focus-visible:ring-primary")}
                >
                    {body}
                </Link>
            )}
            {manage && <PersonMenu person={p} />}
        </li>
    );
}
