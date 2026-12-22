import { notFound, redirect } from "next/navigation";
import { getCurrentMember } from "@/lib/auth";
import { listActiveClients } from "@/lib/clients";
import { listMembers } from "@/lib/members";
import { listProjectMembers, listAllProjects } from "@/lib/projects";
import { getProjectSow, listProjectDeliverables, listProjectMilestones } from "@/lib/sow";
import { listProjectTasks } from "@/lib/tasks";
import { listProjectTaskAssignments } from "@/lib/taskAssignments";
import { listProjectFiles } from "@/lib/files";
import { listProjectCheckIns } from "@/lib/checkIns";
import { fromIcal } from "@/lib/meetingSchedule";
import { nyDay } from "@/domain/checkIns";
import { dayList, dayOf, fmtTime, nextMeeting } from "./_sow/dates";
import { OngoingView } from "./_ongoing/ongoing";
import type { FileKind, OngoingData } from "./_ongoing/data";

type Project = Awaited<ReturnType<typeof listAllProjects>>[number];

function fileKind(mime: string | null, name: string): FileKind {
    if (!mime) return "link";
    if (mime === "application/pdf") return "pdf";
    if (/spreadsheet|excel|csv/.test(mime)) return "sheet";
    if (/presentation|powerpoint/.test(mime)) return "slides";
    if (/document|word|text/.test(mime) || /\.docx?$/i.test(name)) return "doc";
    return "file";
}

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export async function Ongoing({ project, searchParams }: { project: Project; searchParams: SearchParams }) {
    const member = await getCurrentMember();
    if (!member) redirect("/login");
    const query = await searchParams;
    const one = (v: string | string[] | undefined) => typeof v === "string" ? v : null;

    const id = project.id;
    const [sow, milestones, deliverables, tasks, assignments, files, checkIns, team, clients, members] = await Promise.all([
        getProjectSow(id),
        listProjectMilestones(id),
        listProjectDeliverables(id),
        listProjectTasks(id),
        listProjectTaskAssignments(id),
        listProjectFiles(id),
        listProjectCheckIns(id),
        listProjectMembers(id),
        listActiveClients(),
        listMembers(),
    ]);
    if (!sow) notFound();

    const now = new Date();
    const today = nyDay(now);
    const role = team.find((m) => m.memberId === member.id)?.projectRole;
    // a finished project is read-only for everyone, e-board included
    const completed = project.status === "completed";
    const canManage = !completed && (member.role === "eboard" || role === "manager");
    const isOnProject = member.role === "eboard" || !!role;
    const meetings = [
        { label: "Client", ical: sow.clientSync },
        { label: "Team", ical: sow.teamSync },
    ].flatMap(({ label, ical }) => {
        const schedule = fromIcal(ical);
        const next = schedule && nextMeeting(schedule, today);
        if (!schedule || !next) return [];
        return [{
            label,
            next,
            time: fmtTime(schedule.time),
            when: `${dayList(schedule.days)}${schedule.interval === 2 ? " every other week" : ""} · ${fmtTime(schedule.time)}`,
            length: `${schedule.minutes} min`,
        }];
    });
    const personIds = new Set([
        ...team.map((m) => m.memberId),
        ...files.map((f) => f.uploadedBy),
        ...checkIns.map((c) => c.authorId),
        // someone who left keeps the tasks they finished, so they're named on them
        ...assignments.map((a) => a.memberId),
    ]);
    const oversight: OngoingData["oversight"] = [
        { label: "Executive director", id: sow.execDirector },
        { label: "G/A director", id: sow.directorGa },
        { label: "Executive manager", id: sow.execManager },
    ].flatMap(({ label, id }) => {
        const person = members.find((m) => m.id === id);
        return person ? [{ label, id: person.id, name: person.name }] : [];
    });
    if (sow.advisor) oversight.push({ label: "Advisor", id: null, name: sow.advisor });

    return (
        <OngoingView
            key={project.id}
            project={{ id, name: project.name, description: project.description, signedAt: nyDay(sow.signedAt ?? project.createdAt), driveFolderId: project.driveFolderId }}
            today={today}
            now={now}
            client={clients.find((c) => c.id === project.clientId)}
            team={team}
            people={[
                ...team.map(({ memberId, name }) => ({ id: memberId, name })),
                ...members.filter((m) => personIds.has(m.id) && !team.some((t) => t.memberId === m.id)).map(({ id, name }) => ({ id, name })),
            ]}
            oversight={oversight}
            meetings={meetings}
            milestones={milestones}
            deliverables={deliverables.map(({ id, milestoneId, title, description, completedAt, startDate, endDate }) => ({
                id, milestoneId, title, description, completedAt, start: dayOf(startDate), end: dayOf(endDate),
            }))}
            tasks={tasks.map((t) => ({
                id: t.taskNo,
                title: t.title,
                description: t.description ?? "",
                status: t.status,
                deadline: t.deadline ? dayOf(t.deadline) : null,
                milestoneId: t.milestoneId,
                deliverableId: t.deliverableId,
                completedAt: t.completedAt,
                assignees: assignments.filter((a) => a.taskNo === t.taskNo).map((a) => a.memberId),
            }))}
            files={files.map(({ id, scope, name, url, milestoneId, deliverableId, uploadedBy, taskNo, mimeType, createdAt }) => ({
                id, scope, name, url, milestoneId, deliverableId, uploadedBy,
                kind: fileKind(mimeType, name), taskId: taskNo, createdAt,
            }))}
            checkIns={checkIns}
            memberId={member.id}
            completed={completed}
            canManage={canManage}
            canUpload={!completed && isOnProject}
            // the PDF route lets every active member in
            canViewPdf
            openOnLoad={{
                deliverable: one(query.deliverable),
                task: one(query.task),
                lateTasks: query.tasks === "late",
                checkIn: query.checkin !== undefined,
            }}
        />
    );
}
