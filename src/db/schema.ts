import { pgTable, pgEnum, uuid, text, timestamp, primaryKey, date, check, integer, foreignKey, bigint, uniqueIndex, index, PgTableExtraConfigValue, unique, jsonb } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { DoneItem } from "./tools/types/doneItem";

export const memberRole = pgEnum("member_role", ["member", "eboard", "alumni"]);
export const memberStatus = pgEnum("member_status", ["invited", "active", "disabled"]);
export const projectRole = pgEnum("project_role", ["analyst", "manager"]);
export const projectStatus = pgEnum("project_status", ["open", "ongoing", "closed", "completed"]);
export const taskStatus = pgEnum("task_status", ["ongoing", "completed", "cancelled"]);
export const sowStatus = pgEnum("sow_status", ["draft", "ready"]);
export const fileScope = pgEnum("file_scope", ["org", "eboard", "project", "sow", "milestone", "deliverable", "task"]);
export const checkInStatus = pgEnum("check_in_status", ["good", "risk", "stalled"]);


export const clients = pgTable("clients", {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    contactName: text("contact_name"),
    secondaryContactName: text("secondary_contact_name"),
    secondaryEmail: text("secondary_email"),
    secondaryPhone: text("secondary_phone"),
});

export const members = pgTable("members", {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    role: memberRole("role").notNull().default("member"),
    status: memberStatus("status").notNull().default("invited"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    googleSub: text("google_sub").unique(),
    googlePermissionId: text("google_permission_id").unique(),
    // names from UNION_MAJORS in src/lib/majors.ts, checked in code; first is the primary major
    majors: text("majors").array().notNull().default(sql`'{}'::text[]`),
    classYear: integer("class_year"),
    // when they finished or skipped the first sign-in onboarding; null sends them to /welcome
    onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
    nickname: text("nickname"),
},
(t) => [
    uniqueIndex("members_email_lower_unique").on(sql`lower(${t.email})`),
    check("members_majors_max_two", sql`cardinality(${t.majors}) <= 2`),
]);

export const projects = pgTable("projects", {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "restrict"}),
    name: text("name").notNull(),
    description: text("description"),
    status: projectStatus("status").notNull().default("open"),
    driveFolderId: text("drive_folder_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
    index("projects_created_at_idx").on(t.createdAt),
]);

export const terms = pgTable("terms", {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on").notNull()
},
(t) => [
    check("terms_id_format", sql`${t.id} ~ '^(FA|WI|SP|SU)[0-9]{2}$'`),
    check("terms_dates_order", sql`${t.endsOn} > ${t.startsOn}`),
  ]
);

export const tasks = pgTable("tasks", {
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    taskNo: uuid("task_no").notNull().defaultRandom(),
    title: text("title").notNull(),
    description: text("description"),
    deadline: timestamp("deadline", { withTimezone: true }),
    status: taskStatus("status").notNull().default("ongoing"),
    completedAt: timestamp("completed_at", { withTimezone: true }),

    milestoneId: uuid("milestone_id"),

    deliverableId: uuid("deliverable_id"),
},
(t) => [
    primaryKey({ columns: [t.projectId, t.taskNo]}),
    foreignKey({
        columns: [t.projectId, t.milestoneId],
        foreignColumns: [sowMilestones.projectId, sowMilestones.id],
        name: "milestone_fk"
    }).onDelete("cascade"),
    foreignKey({
        columns: [t.projectId, t.milestoneId, t.deliverableId],
        foreignColumns: [milestoneDeliverables.projectId, milestoneDeliverables.milestoneId, milestoneDeliverables.id],
        name: "deliverable_fk"
    }).onDelete("cascade"),

    check("one_parent", sql`${t.deliverableId} IS NULL OR ${t.milestoneId} IS NOT NULL`),

    index("task_target_idx").on(t.projectId, t.milestoneId, t.deliverableId),
]);

export const projectMembers = pgTable("project_members", {
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    memberId: uuid("member_id").notNull().references(() => members.id, { onDelete: "restrict" }),
    projectRole: projectRole("project_role").notNull(),
    // set when they come off the project. The row stays, so their history and the tasks
    // they finished stay with it; null means they're on the team now
    leftAt: timestamp("left_at", { withTimezone: true }),
},
(t) => [primaryKey({ columns: [t.projectId, t.memberId] })]
)

export const projectTerms = pgTable("project_terms", {
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    termId: text("term_id").notNull().references(() => terms.id, { onDelete: "restrict" }),
},
(t) => [
    primaryKey({ 
        columns: [t.projectId, t.termId]
    }),
]
);

export const taskAssignments = pgTable("task_assignments", {
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    taskNo: uuid("task_no").notNull(),
    memberId: uuid("member_id").notNull(),
},
(t) => [
    primaryKey({ columns: [t.projectId, t.taskNo, t.memberId] }),
    foreignKey({ 
        name: "task_assignments_project_task_fk", 
        columns: [t.projectId, t.taskNo],
        foreignColumns: [tasks.projectId, tasks.taskNo],
    }).onDelete("cascade"),
    foreignKey({ 
        columns: [t.projectId, t.memberId], 
        foreignColumns: [projectMembers.projectId, projectMembers.memberId] 
    }).onDelete("cascade")
]);

export const files = pgTable("files", {
    id: uuid("id").primaryKey().defaultRandom(),
    scope: fileScope("scope").notNull(),
    url: text("url").notNull(),
    driveFileId: text("drive_file_id").unique(),

    projectId: uuid("project_id").references(() => projects.id, { onDelete: "cascade" }),

    milestoneId: uuid("milestone_id"),

    deliverableId: uuid("deliverable_id"),

    taskNo: uuid("task_no"),

    name: text("name").notNull(),
    mimeType: text("mime_type"),
    sizeBytes: bigint("size_bytes", { mode: "number" }),
    uploadedBy: uuid("uploaded_by").references(() => members.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
},
(t) => [
    foreignKey({
        columns: [t.projectId, t.milestoneId],
        foreignColumns: [sowMilestones.projectId, sowMilestones.id],
        name: "milestone_fk",
    }).onDelete("cascade"),
    foreignKey({
        columns: [t.projectId, t.milestoneId, t.deliverableId],
        foreignColumns: [milestoneDeliverables.projectId, milestoneDeliverables.milestoneId, milestoneDeliverables.id],
        name: "deliverable_fk",
    }).onDelete("cascade"),
    foreignKey({
        columns: [t.projectId, t.taskNo],
        foreignColumns: [tasks.projectId, tasks.taskNo],
    }).onDelete("cascade"),

    check("files_scope_shape", sql`
        (
            ${t.scope} IN ('org', 'eboard') 
            AND num_nonnulls(${t.projectId}, ${t.milestoneId}, ${t.deliverableId}, ${t.taskNo}) = 0
        ) OR
        (
            ${t.scope} IN ('project', 'sow') 
            AND ${t.projectId} IS NOT NULL 
            AND num_nonnulls(${t.milestoneId}, ${t.deliverableId}, ${t.taskNo}) = 0
        ) OR
        (
            ${t.scope} = 'milestone' 
            AND ${t.projectId} IS NOT NULL 
            AND ${t.milestoneId} IS NOT NULL 
            AND ${t.deliverableId} IS NULL 
            AND ${t.taskNo} IS NULL
        ) OR
        (
            ${t.scope} = 'deliverable' 
            AND ${t.projectId} IS NOT NULL 
            AND ${t.milestoneId} IS NOT NULL 
            AND ${t.deliverableId} IS NOT NULL 
            AND ${t.taskNo} IS NULL
        ) OR
        (
            ${t.scope} = 'task' 
            AND ${t.projectId} IS NOT NULL 
            AND ${t.taskNo} IS NOT NULL 
            AND ${t.milestoneId} IS NULL 
            AND ${t.deliverableId} IS NULL
        )
    `),
    check("files_upload_or_link", sql`
        (
            ${t.driveFileId} IS NOT NULL 
            AND ${t.mimeType} IS NOT NULL 
            AND ${t.sizeBytes} IS NOT NULL
        ) OR
        (
            ${t.driveFileId} IS NULL 
            AND ${t.mimeType} IS NULL 
            AND ${t.sizeBytes} IS NULL
        )
    `),
    check("files_url_format", sql`${t.url} ~ '^https?://'`),
    check("files_size_positive", sql`${t.sizeBytes} IS NULL OR ${t.sizeBytes} >= 0`),

    index("deliverable_files_idx").on(t.projectId, t.milestoneId, t.deliverableId),
    index("task_files_idx").on(t.projectId, t.taskNo),

    unique("files_project_id_id_unique").on(t.projectId, t.id),
]);


export const sow = pgTable("sow", {
    projectId: uuid("project_id").primaryKey().references(() => projects.id, { onDelete: "cascade" }),
    status: sowStatus("status").notNull().default("draft"),

    signedFileId: uuid("signed_file_id"),
    signedAt: timestamp("signed_at", { withTimezone: true }),

    execDirector: uuid("exec_director").references(() => members.id, { onDelete: "set null" }),
    directorGa: uuid("director_ga").references(() => members.id, { onDelete: "set null" }),
    execManager: uuid("exec_manager").references(() => members.id, { onDelete: "set null" }),
    advisor: text("advisor"),

    studentGoals: text("student_goals").array().notNull().default(sql`'{}'::text[]`),
    clientGoals: text("client_goals").array().notNull().default(sql`'{}'::text[]`),
    clientSync: text("client_sync").notNull().default(""), // RFC 5545 // NEED TO CHECK !== "" BEFORE READY
    teamSync: text("team_sync").notNull().default(""), // RFC 5545 // NEED TO CHECK !== "" BEFORE READY
    clientResponsibilities: text("client_responsibilities").array().notNull().default(sql`'{}'::text[]`),
}, (t): PgTableExtraConfigValue[] => [
    foreignKey({
        columns: [t.projectId, t.signedFileId],
        foreignColumns: [files.projectId, files.id],
        name: "sow_signed_file_fk"
    }),
    // one e-board member holds at most one SOW position; a comparison with null passes
    check("sow_distinct_people", sql`
        ${t.execManager} <> ${t.directorGa}
        AND ${t.execManager} <> ${t.execDirector}
        AND ${t.directorGa} <> ${t.execDirector}
    `),
]);

export const sowMilestones = pgTable("sow_milestones", {
    projectId: uuid("project_id").notNull().references(() => sow.projectId, { onDelete: "cascade" }),
    id: uuid("id").notNull().defaultRandom(),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
}, (t) => [
    primaryKey({ columns: [t.projectId, t.id] })
]);
// when all deliverables have completedAt, display milestone as ready
export const milestoneDeliverables = pgTable("milestone_deliverables", {
    projectId: uuid("project_id").notNull(),
    milestoneId: uuid("milestone_id").notNull(),
    id: uuid("id").notNull().defaultRandom(),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    startDate: timestamp("start_date", { withTimezone: true }).notNull(),
    endDate: timestamp("end_date", { withTimezone: true }).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
}, (t) => [
    primaryKey({ columns: [t.projectId, t.milestoneId, t.id] }),
    foreignKey({
        columns: [t.projectId, t.milestoneId],
        foreignColumns: [sowMilestones.projectId, sowMilestones.id],
        name: "deliverable_milestone_fk"
    }).onDelete("cascade"),
    check("valid_timeframe",
         sql`${t.startDate} <= ${t.endDate}`),
]);


export const checkIns = pgTable("check_ins", {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    status: checkInStatus("status").notNull(),
    report: text("report"),
    blockers: text("blockers"),
    lastClientContact: date("last_client_contact").notNull(),
    weekOf: date("week_of").notNull(), // the Friday this check-in counts for
    authorId: uuid("author_id").references(() => members.id, { onDelete: "set null" }),
    done: jsonb("done").$type<DoneItem[]>().notNull().default(sql`'[]'::jsonb`),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
    unique("one_check_in_per_week").on(t.projectId, t.weekOf),
]);