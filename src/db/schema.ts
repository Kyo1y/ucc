import { pgTable, pgEnum, uuid, text, timestamp, primaryKey, date, check, integer, foreignKey, AnyPgColumn, bigint, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const memberRole = pgEnum("member_role", ["member", "eboard", "alumni"]);
export const memberStatus = pgEnum("member_status", ["invited", "active", "disabled"]);
export const projectRole = pgEnum("project_role", ["analyst", "manager"]);
export const projectStatus = pgEnum("project_status", ["open", "ongoing", "closed", "completed"]);
export const taskStatus = pgEnum("task_status", ["ongoing", "completed", "cancelled"]);
export const sowStatus = pgEnum("sow_status", ["draft", "ready"]);
export const deliverableStatus = pgEnum("deliverable_status", ["not_started", "in_progress", "completed"]);
export const fileScope = pgEnum("file_scope", ["org", "eboard", "project", "deliverable", "task"]);


export const clients = pgTable("clients", {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    email: text("email").notNull(),
    phone: text("phone"),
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
},
(t) => [
    uniqueIndex("members_email_lower_unique").on(sql`lower(${t.email})`),
]);

export const projects = pgTable("projects", {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "restrict"}),
    name: text("name").notNull(),
    description: text("description"),
    status: projectStatus("status").notNull().default("open"),
    driveFolderId: text("drive_folder_id"),
});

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
    deliverableNo: integer("deliverable_no"),
    title: text("title").notNull(),
    description: text("description"),
    deadline: timestamp("deadline", { withTimezone: true }),
    status: taskStatus("status").notNull().default("ongoing"),
},
(t) => [
    primaryKey({ columns: [t.projectId, t.taskNo]}),
    foreignKey({ 
        name: "tasks_project_deliverable_fk",
        columns: [t.projectId, t.deliverableNo], 
        foreignColumns: [sowDeliverables.projectId, sowDeliverables.deliverableNo] 
    }).onDelete("cascade"),
]
);

export const projectMembers = pgTable("project_members", {
    projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    memberId: uuid("member_id").notNull().references(() => members.id, { onDelete: "restrict" }),
    projectRole: projectRole("project_role").notNull()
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

export const projectSow = pgTable("project_sow", {
    projectId: uuid("project_id").primaryKey().references(() => projects.id, { onDelete: "cascade" }),
    status: sowStatus("status").notNull().default("draft"),

    clientGoals: text("client_goals").array().notNull().default(sql`'{}'::text[]`),
    studentGoals: text("student_goals").array().notNull().default(sql`'{}'::text[]`),
    clientMeetingSchedule: text("client_meeting_schedule"),     // e.g. "Fridays 3:30 PM, monthly"
    internalMeetingSchedule: text("internal_meeting_schedule"), // e.g. "Weekly Monday 6:30"

    // dropdowns of e-board members, nullable while drafting
    executiveManagerId: uuid("executive_manager_id").references(() => members.id, { onDelete: "restrict" }),
    gaDirectorId: uuid("ga_director_id").references(() => members.id, { onDelete: "restrict" }),
    executiveDirectorId: uuid("executive_director_id").references(() => members.id, { onDelete: "restrict" }),

    // advisors are typed in by hand
    kenneyCenterAdvisorName: text("kenney_center_advisor_name"),
    kenneyCenterAdvisorEmail: text("kenney_center_advisor_email"),
    staffAdvisorName: text("staff_advisor_name"),
    staffAdvisorEmail: text("staff_advisor_email"),

    readyAt: timestamp("ready_at", { withTimezone: true }),  // becomes the PM's signature date
    signedFileId: uuid("signed_file_id").references((): AnyPgColumn => files.id, { onDelete: "set null" }),                // the uploaded signed PDF in Drive
    signedAt: timestamp("signed_at", { withTimezone: true }),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
},
(t) => [
    // ready_at is set exactly when status is "ready"
    check("sow_ready_at", sql`(${t.status} = 'ready') = (${t.readyAt} is not null)`),
]);

export const sowMilestones = pgTable("sow_milestones", {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id").notNull().references(() => projectSow.projectId, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    milestone: text("milestone").notNull(),   // "Discovery Call", "Phase 1", ...
    description: text("description"),
    targetStart: date("target_start"),       // both null = TBD
    targetEnd: date("target_end"),           // null = single day
},
(t) => [
    check("sow_milestones_target_range",
        sql`${t.targetEnd} is null or (${t.targetStart} is not null and ${t.targetEnd} >= ${t.targetStart})`),
]);

export const sowDeliverables = pgTable("sow_deliverables", {
    projectId: uuid("project_id").notNull().references(() => projectSow.projectId, { onDelete: "cascade" }),
    deliverableNo: integer("deliverable_no").notNull(),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    deadline: timestamp("deadline", { withTimezone: true }),
    status: deliverableStatus("status").notNull().default("not_started"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
},
(t) => [
    primaryKey({ columns: [t.projectId, t.deliverableNo] }),
    // completed_at is set exactly when status is "completed"
    check("sow_deliverables_completed_at",
        sql`(${t.status} = 'completed') = (${t.completedAt} is not null)`),
]);

export const files = pgTable("files", {
    id: uuid("id").primaryKey().defaultRandom(),
    scope: fileScope("scope").notNull(),
    url: text("url").notNull(),
    driveFileId: text("drive_file_id").unique(),
    projectId: uuid("project_id").references(() => projects.id, { onDelete: "cascade" }),
    deliverableNo: integer("deliverable_no"),
    taskNo: uuid("task_no"),
    name: text("name").notNull(),          // original filename, shown in the UI
    mimeType: text("mime_type"),
    sizeBytes: bigint("size_bytes", { mode: "number" }),
    uploadedBy: uuid("uploaded_by").references(() => members.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
},
(t) => [
    foreignKey({
        columns: [t.projectId, t.deliverableNo],
        foreignColumns: [sowDeliverables.projectId, sowDeliverables.deliverableNo],
    }).onDelete("cascade"),
    foreignKey({
        columns: [t.projectId, t.taskNo],
        foreignColumns: [tasks.projectId, tasks.taskNo],
    }).onDelete("cascade"),

    // which IDs must be set depends on the scope
    check("files_scope_shape", sql`
        (${t.scope} in ('org', 'eboard') and ${t.projectId} is null and ${t.deliverableNo} is null and ${t.taskNo} is null) or
        (${t.scope} = 'project'     and ${t.projectId} is not null and ${t.deliverableNo} is null and ${t.taskNo} is null) or
        (${t.scope} = 'deliverable' and ${t.projectId} is not null and ${t.deliverableNo} is not null and ${t.taskNo} is null) or
        (${t.scope} = 'task'        and ${t.projectId} is not null and ${t.taskNo} is not null and ${t.deliverableNo} is null)`),

    // an upload has a Drive ID, type and size; a pasted link has none of them
    check("files_upload_or_link", sql`
        (${t.driveFileId} is not null and ${t.mimeType} is not null and ${t.sizeBytes} is not null) or
        (${t.driveFileId} is null and ${t.mimeType} is null and ${t.sizeBytes} is null)`),

    check("files_url_format", sql`${t.url} ~ '^https?://'`),
    check("files_size_positive", sql`${t.sizeBytes} is null or ${t.sizeBytes} >= 0`),
]);

export const googleConnection = pgTable("google_connection", {
    id: integer("id").primaryKey().default(1),
    googleEmail: text("google_email").notNull(),             // which account is connected
    refreshTokenEncrypted: text("refresh_token_encrypted").notNull(),
    scope: text("scope").notNull(),                          // what Google actually granted
    connectedBy: uuid("connected_by").references(() => members.id, { onDelete: "set null" }),
    connectedAt: timestamp("connected_at", { withTimezone: true }).notNull().defaultNow(),
},
(t) => [check("google_connection_single_row", sql`${t.id} = 1`)]
);

