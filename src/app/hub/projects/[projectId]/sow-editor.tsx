"use client";

import { ProfileLink } from "@/components/hub/ui";
import { useState } from "react";
import Link from "next/link";
import { CalendarClockIcon, ChartGanttIcon, ChevronLeftIcon, HandshakeIcon, RouteIcon, TargetIcon } from "lucide-react";
import { fromIcal } from "@/lib/meetingSchedule";
import { cn } from "@/lib/utils";
import { SowProvider, useSow, type SowData } from "./_sow/context";
import { dayOf, longRange, span } from "./_sow/dates";
import { Cell, DIM_WHEN_READY } from "./_sow/ui";
import { Bullets } from "./_sow/bullets";
import { Meetings } from "./_sow/meetings";
import { Timeline, TimelineMeta } from "./_sow/timeline";
import { People, PeopleDrawer, useWide } from "./_sow/people";
import { NextSteps } from "./_sow/next-steps";
import { Dock } from "./_sow/dock";
import { useEscapeLeavesPickers } from "./_sow/escape";

// The SOW editor: one grid, edge to edge, with hairlines between the cells.
// Header, goals | meetings, the timeline, responsibilities | what's next.
// People sit in their own column (a drawer where it doesn't fit). A floating
// ring says what's left before Mark ready, and which keys work in the field
// you're in. The pieces live in ./_sow
export function SowEditor(data: SowData) {
    return (
        <SowProvider data={data}>
            <Editor />
        </SowProvider>
    );
}

function Editor() {
    const { ready, canEdit, started } = useSow();
    useEscapeLeavesPickers();
    // the dock's checklist and whether the dock is hidden live here, so the
    // Mark ready step can open the checklist too
    const [listOpen, setListOpen] = useState(false);
    const [dockHidden, setDockHidden] = useState(false);
    const showChecklist = () => {
        setDockHidden(false);
        setListOpen(true);
    };
    // the people column only where it fits beside the SOW; elsewhere a drawer
    const wide = useWide();

    return (
        <>
            {/* the 1px gaps show the grid's own background, so every cell
                touches its neighbours and the page edges. At least a screen
                tall so it never ends in empty page. data-ready: once the SOW is
                marked ready every block but "What happens next" darkens */}
            <div
                data-ready={(ready && !started) || undefined}
                className="group/sow reveal grid min-h-(--hub-viewport-height) gap-px overflow-clip bg-black/[0.06] lg:grid-cols-[minmax(0,1fr)_18.5rem]"
            >
                <div className="grid min-w-0 gap-px md:grid-cols-2">
                    <Header className="md:col-span-2" />
                    <Cell id="goals" title="Goals" icon={<TargetIcon />} block="goals">
                        <div className="grid gap-x-6 gap-y-4 @lg:grid-cols-2">
                            <Bullets list="clientGoals" heading="Client" placeholder="Add a goal" />
                            <Bullets list="studentGoals" heading="Students" placeholder="What will the team learn?" />
                        </div>
                    </Cell>
                    <Cell id="meetings" title="Meetings" icon={<CalendarClockIcon />} block="meetings">
                        <Meetings />
                    </Cell>
                    <Cell id="timeline" title="Timeline" icon={<ChartGanttIcon />} block="timeline" meta={<TimelineMeta />} className="pb-0 md:col-span-2">
                        <Timeline />
                    </Cell>
                    {/* bottom row: room under the content so the dock never covers it */}
                    <Cell id="responsibilities" title="Client responsibilities" icon={<HandshakeIcon />} block="responsibilities" className="pb-24">
                        <Bullets list="clientResponsibilities" heading="The client agrees to" placeholder="Add a responsibility" />
                    </Cell>
                    <Cell id="next-steps" title="What happens next" icon={<RouteIcon />} bright className="pb-24">
                        <NextSteps onShowChecklist={showChecklist} />
                    </Cell>
                </div>
                {/* the column runs the full height of the grid; its content is
                    pinned to the window, one screen tall, so people are always
                    in view. Scrolling is only a fallback for very short windows */}
                {wide && (
                    <aside aria-label="People" className={cn("min-w-0 bg-card", DIM_WHEN_READY)}>
                        <div className="sticky top-0 h-(--hub-viewport-height) overflow-y-auto overscroll-contain [scrollbar-width:thin]">
                            <People />
                        </div>
                    </aside>
                )}
            </div>
            {!wide && <PeopleDrawer />}
            {/* nothing to track for someone who can only read a draft */}
            {!started && (canEdit || ready) && (
                <Dock open={listOpen} onOpenChange={setListOpen} hidden={dockHidden} onHiddenChange={setDockHidden} />
            )}
        </>
    );
}

function Header({ className }: { className?: string }) {
    const { projectName, projectId, client, team, sow, deliverables, ready, started } = useSow();
    const pm = team.find((t) => t.projectRole === "manager");
    const start = deliverables.map((d) => dayOf(d.startDate)).sort()[0];
    const end = deliverables.map((d) => dayOf(d.endDate)).sort().at(-1);
    const teamSync = fromIcal(sow.teamSync);

    return (
        <section aria-label="Project" className={cn("flex flex-wrap items-end gap-x-8 gap-y-4 bg-card p-5", DIM_WHEN_READY, className)}>
            {/* the title keeps at least ~20rem; the stats wrap under it before squeezing it */}
            <div className="min-w-0 flex-1 basis-[20rem]">
                <div className="mb-1.5 flex items-center gap-2 text-[12px]">
                    <Link href={started ? `/hub/projects/${projectId}` : "/hub/projects"} className="-ml-1 inline-flex items-center gap-0.5 text-muted-foreground transition hover:text-foreground">
                        <ChevronLeftIcon className="size-3.5" /> {started ? "Project" : "Projects"}
                    </Link>
                    <span aria-hidden className="text-black/15">/</span>
                    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-medium", ready ? "bg-accent text-primary" : "bg-secondary text-muted-foreground")}>
                        <span className={cn("size-1.5 rounded-full", ready ? "bg-primary" : "bg-muted-foreground/60")} />
                        {ready ? "Ready" : "Draft"}
                    </span>
                    <span className="text-muted-foreground">Statement of work</span>
                </div>
                <h1 className="wrap-anywhere text-[28px] leading-tight font-semibold tracking-[-0.03em]">{projectName}</h1>
                <p className="mt-1 wrap-anywhere text-[14px] text-muted-foreground">
                    {client ? <>For <span className="text-foreground/80">{client.name}</span></> : "Client archived"}
                    {pm && <> · led by <ProfileLink id={pm.memberId} className="text-foreground/80">{pm.name}</ProfileLink></>}
                </p>
            </div>
            {/* the numbers people ask about first */}
            {start && end && (
                <dl className="flex gap-6 text-[12px]">
                    <Stat label="Runs" value={longRange(start, end)} />
                    <Stat label="Length" value={span(start, end)} />
                    <Stat label="Meets" value={teamSync ? `${teamSync.days.length}× / ${teamSync.interval === 2 ? "2 wks" : "wk"}` : "—"} />
                </dl>
            )}
        </section>
    );
}

function Stat({ label, value }: { label: string; value: string }) {
    return (
        <div>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 text-[14px] font-medium tabular-nums">{value}</dd>
        </div>
    );
}
