CREATE TYPE "public"."deliverable_status" AS ENUM('not_started', 'in_progress', 'completed');--> statement-breakpoint
CREATE TYPE "public"."file_scope" AS ENUM('org', 'eboard', 'project', 'deliverable', 'task');--> statement-breakpoint
CREATE TYPE "public"."member_role" AS ENUM('member', 'eboard', 'alumni');--> statement-breakpoint
CREATE TYPE "public"."member_status" AS ENUM('invited', 'active', 'inactive', 'disabled');--> statement-breakpoint
CREATE TYPE "public"."project_role" AS ENUM('analyst', 'manager');--> statement-breakpoint
CREATE TYPE "public"."project_status" AS ENUM('open', 'ongoing', 'closed', 'completed');--> statement-breakpoint
CREATE TYPE "public"."sow_status" AS ENUM('draft', 'ready');--> statement-breakpoint
CREATE TYPE "public"."task_status" AS ENUM('ongoing', 'completed', 'cancelled');--> statement-breakpoint
CREATE TABLE "clients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"archived_at" timestamp with time zone,
	"email" text NOT NULL,
	"phone" text
);
--> statement-breakpoint
CREATE TABLE "files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"scope" "file_scope" NOT NULL,
	"url" text NOT NULL,
	"drive_file_id" text,
	"project_id" uuid,
	"deliverable_no" integer,
	"task_no" uuid,
	"name" text NOT NULL,
	"mime_type" text,
	"size_bytes" bigint,
	"uploaded_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "files_drive_file_id_unique" UNIQUE("drive_file_id"),
	CONSTRAINT "files_scope_shape" CHECK (
        ("files"."scope" in ('org', 'eboard') and "files"."project_id" is null and "files"."deliverable_no" is null and "files"."task_no" is null) or
        ("files"."scope" = 'project'     and "files"."project_id" is not null and "files"."deliverable_no" is null and "files"."task_no" is null) or
        ("files"."scope" = 'deliverable' and "files"."project_id" is not null and "files"."deliverable_no" is not null and "files"."task_no" is null) or
        ("files"."scope" = 'task'        and "files"."project_id" is not null and "files"."task_no" is not null and "files"."deliverable_no" is null)),
	CONSTRAINT "files_upload_or_link" CHECK (
        ("files"."drive_file_id" is not null and "files"."mime_type" is not null and "files"."size_bytes" is not null) or
        ("files"."drive_file_id" is null and "files"."mime_type" is null and "files"."size_bytes" is null)),
	CONSTRAINT "files_url_format" CHECK ("files"."url" ~ '^https?://'),
	CONSTRAINT "files_size_positive" CHECK ("files"."size_bytes" is null or "files"."size_bytes" >= 0)
);
--> statement-breakpoint
CREATE TABLE "google_connection" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"google_email" text NOT NULL,
	"refresh_token_encrypted" text NOT NULL,
	"scope" text NOT NULL,
	"connected_by" uuid,
	"connected_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "google_connection_single_row" CHECK ("google_connection"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text,
	"role" "member_role" DEFAULT 'member' NOT NULL,
	"status" "member_status" DEFAULT 'invited' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "project_members" (
	"project_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"project_role" "project_role" NOT NULL,
	CONSTRAINT "project_members_project_id_member_id_pk" PRIMARY KEY("project_id","member_id")
);
--> statement-breakpoint
CREATE TABLE "project_sow" (
	"project_id" uuid PRIMARY KEY NOT NULL,
	"status" "sow_status" DEFAULT 'draft' NOT NULL,
	"client_goals" text[] DEFAULT '{}'::text[] NOT NULL,
	"student_goals" text[] DEFAULT '{}'::text[] NOT NULL,
	"client_meeting_schedule" text,
	"internal_meeting_schedule" text,
	"executive_manager_id" uuid,
	"ga_director_id" uuid,
	"executive_director_id" uuid,
	"kenney_center_advisor_name" text,
	"kenney_center_advisor_email" text,
	"staff_advisor_name" text,
	"staff_advisor_email" text,
	"ready_at" timestamp with time zone,
	"signed_file_id" uuid,
	"signed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sow_ready_at" CHECK (("project_sow"."status" = 'ready') = ("project_sow"."ready_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "project_terms" (
	"project_id" uuid NOT NULL,
	"term_id" text NOT NULL,
	CONSTRAINT "project_terms_project_id_term_id_pk" PRIMARY KEY("project_id","term_id")
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"status" "project_status" DEFAULT 'open' NOT NULL,
	"drive_folder_id" text
);
--> statement-breakpoint
CREATE TABLE "sow_deliverables" (
	"project_id" uuid NOT NULL,
	"deliverable_no" integer NOT NULL,
	"position" integer NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"deadline" timestamp with time zone,
	"status" "deliverable_status" DEFAULT 'not_started' NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "sow_deliverables_project_id_deliverable_no_pk" PRIMARY KEY("project_id","deliverable_no"),
	CONSTRAINT "sow_deliverables_completed_at" CHECK (("sow_deliverables"."status" = 'completed') = ("sow_deliverables"."completed_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "sow_milestones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"milestone" text NOT NULL,
	"description" text,
	"target_start" date,
	"target_end" date,
	CONSTRAINT "sow_milestones_target_range" CHECK ("sow_milestones"."target_end" is null or ("sow_milestones"."target_start" is not null and "sow_milestones"."target_end" >= "sow_milestones"."target_start"))
);
--> statement-breakpoint
CREATE TABLE "task_assignments" (
	"project_id" uuid NOT NULL,
	"task_no" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	CONSTRAINT "task_assignments_project_id_task_no_member_id_pk" PRIMARY KEY("project_id","task_no","member_id")
);
--> statement-breakpoint
CREATE TABLE "tasks" (
	"project_id" uuid NOT NULL,
	"task_no" uuid NOT NULL,
	"deliverable_no" integer,
	"title" text NOT NULL,
	"description" text,
	"deadline" timestamp with time zone,
	"status" "task_status" DEFAULT 'ongoing' NOT NULL,
	CONSTRAINT "tasks_project_id_task_no_pk" PRIMARY KEY("project_id","task_no")
);
--> statement-breakpoint
CREATE TABLE "terms" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	CONSTRAINT "terms_id_format" CHECK ("terms"."id" ~ '^(FA|WI|SP|SU)[0-9]{2}$'),
	CONSTRAINT "terms_dates_order" CHECK ("terms"."ends_on" > "terms"."starts_on")
);
--> statement-breakpoint
ALTER TABLE "files" ADD CONSTRAINT "files_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "files" ADD CONSTRAINT "files_uploaded_by_members_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."members"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "files" ADD CONSTRAINT "files_project_id_deliverable_no_sow_deliverables_project_id_deliverable_no_fk" FOREIGN KEY ("project_id","deliverable_no") REFERENCES "public"."sow_deliverables"("project_id","deliverable_no") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "files" ADD CONSTRAINT "files_project_id_task_no_tasks_project_id_task_no_fk" FOREIGN KEY ("project_id","task_no") REFERENCES "public"."tasks"("project_id","task_no") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "google_connection" ADD CONSTRAINT "google_connection_connected_by_members_id_fk" FOREIGN KEY ("connected_by") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_sow" ADD CONSTRAINT "project_sow_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_sow" ADD CONSTRAINT "project_sow_executive_manager_id_members_id_fk" FOREIGN KEY ("executive_manager_id") REFERENCES "public"."members"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_sow" ADD CONSTRAINT "project_sow_ga_director_id_members_id_fk" FOREIGN KEY ("ga_director_id") REFERENCES "public"."members"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_sow" ADD CONSTRAINT "project_sow_executive_director_id_members_id_fk" FOREIGN KEY ("executive_director_id") REFERENCES "public"."members"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_sow" ADD CONSTRAINT "project_sow_signed_file_id_files_id_fk" FOREIGN KEY ("signed_file_id") REFERENCES "public"."files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_terms" ADD CONSTRAINT "project_terms_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_terms" ADD CONSTRAINT "project_terms_term_id_terms_id_fk" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sow_deliverables" ADD CONSTRAINT "sow_deliverables_project_id_project_sow_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project_sow"("project_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sow_milestones" ADD CONSTRAINT "sow_milestones_project_id_project_sow_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project_sow"("project_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_assignments" ADD CONSTRAINT "task_assignments_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_assignments" ADD CONSTRAINT "task_assignments_project_task_fk" FOREIGN KEY ("project_id","task_no") REFERENCES "public"."tasks"("project_id","task_no") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_assignments" ADD CONSTRAINT "task_assignments_project_id_member_id_project_members_project_id_member_id_fk" FOREIGN KEY ("project_id","member_id") REFERENCES "public"."project_members"("project_id","member_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_project_deliverable_fk" FOREIGN KEY ("project_id","deliverable_no") REFERENCES "public"."sow_deliverables"("project_id","deliverable_no") ON DELETE restrict ON UPDATE no action;