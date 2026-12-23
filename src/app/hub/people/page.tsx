import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PageContainer, PageHeader } from "@/components/hub/ui";
import { getCurrentMember } from "@/lib/auth";
import { listDisabledMembers, listMembers } from "@/lib/members";
import { listActiveProjects, listProjectMembers } from "@/lib/projects";
import { plural } from "../projects/summary";
import { PeopleList, type Person } from "./people-list";
import { PeopleSkeleton } from "./skeleton";
import { AddPersonDialog } from "./add-person-dialog";

export const metadata: Metadata = { title: "People" };

export default function PeoplePage() {
    return (
        <Suspense fallback={<PeopleSkeleton />}>
            <PeopleContent />
        </Suspense>
    );
}

async function PeopleContent() {
    const viewer = await getCurrentMember();
    if (!viewer) redirect("/login");

    // built from the cached loaders the projects page uses, so assigning someone,
    // taking them off a project or editing a profile already clears what this reads
    const eboard = viewer.role === "eboard";
    // disabled people only reach the e-board, in a tab of their own
    const [members, disabled, projects] = await Promise.all([
        listMembers(),
        eboard ? listDisabledMembers() : [],
        listActiveProjects(),
    ]);
    const teams = await Promise.all(projects.map((p) => listProjectMembers(p.id)));

    // "current" = on an open or ongoing project and not taken off it
    const leads = new Map<string, string[]>();
    const analysts = new Map<string, string[]>();
    projects.forEach((p, i) => {
        for (const t of teams[i]) {
            const map = t.projectRole === "manager" ? leads : analysts;
            map.set(t.memberId, [...(map.get(t.memberId) ?? []), p.name]);
        }
    });

    const people: Person[] = [...members, ...disabled].map((m) => ({
        id: m.id,
        name: m.name,
        email: m.email,
        role: m.role,
        invited: m.status === "invited",
        disabled: m.status === "disabled",
        majors: m.majors,
        classYear: m.classYear,
        leads: leads.get(m.id) ?? [],
        analystOn: analysts.get(m.id) ?? [],
    }));

    // signs the e-board's fallback invite draft
    const inviterName = members.find((m) => m.id === viewer.id)?.name ?? "";

    const listed = people.filter((p) => !p.disabled);
    const alumni = listed.filter((p) => p.role === "alumni").length;
    const subtitle = `${plural(listed.length - alumni, "member")} · ${alumni} alumni`;

    return (
        <PageContainer>
            <PageHeader
                title="People"
                subtitle={subtitle}
                action={eboard ? <AddPersonDialog inviterName={inviterName} /> : undefined}
            />
            {/* the e-board gets a menu on every card but their own */}
            <PeopleList people={people} managerId={eboard ? viewer.id : null} />
        </PageContainer>
    );
}
