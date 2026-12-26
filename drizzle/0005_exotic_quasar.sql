CREATE TABLE "milestone_deliverables" (
	"project_id" uuid NOT NULL,
	"milestone_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"position" integer NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"start_date" timestamp with time zone NOT NULL,
	"end_date" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "milestone_deliverables_project_id_milestone_id_id_pk" PRIMARY KEY("project_id","milestone_id","id"),
	CONSTRAINT "valid_timeframe" CHECK ("milestone_deliverables"."start_date" <= "milestone_deliverables"."end_date")
);
--> statement-breakpoint
CREATE TABLE "sow" (
	"project_id" uuid PRIMARY KEY NOT NULL,
	"status" "sow_status" DEFAULT 'draft' NOT NULL,
	"signed_file_id" uuid,
	"signed_at" timestamp with time zone,
	"exec_director" uuid,
	"director_ga" uuid,
	"exec_manager" uuid,
	"advisor" text,
	"student_goals" text[] DEFAULT '{}'::text[] NOT NULL,
	"client_sync" text DEFAULT '' NOT NULL,
	"team_sync" text DEFAULT '' NOT NULL,
	"client_responsibilities" text[] DEFAULT '{}'::text[] NOT NULL
);
--> statement-breakpoint
ALTER TABLE "project_sow" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sow_deliverables" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "project_sow" CASCADE;--> statement-breakpoint
DROP TABLE "sow_deliverables" CASCADE;--> statement-breakpoint
ALTER TABLE "files" DROP CONSTRAINT "files_scope_shape";--> statement-breakpoint
ALTER TYPE "public"."file_scope" RENAME TO "file_scope_old";--> statement-breakpoint
CREATE TYPE "public"."file_scope" AS ENUM('org', 'eboard', 'project', 'sow', 'milestone', 'deliverable', 'task');--> statement-breakpoint
ALTER TABLE "files" ALTER COLUMN "scope" TYPE "public"."file_scope" USING "scope"::text::"public"."file_scope";--> statement-breakpoint
DROP TYPE "public"."file_scope_old";--> statement-breakpoint
ALTER TABLE "files" DROP CONSTRAINT "files_upload_or_link";--> statement-breakpoint
ALTER TABLE "files" DROP CONSTRAINT "files_size_positive";--> statement-breakpoint
ALTER TABLE "sow_milestones" DROP CONSTRAINT "sow_milestones_target_range";--> statement-breakpoint
ALTER TABLE "files" DROP CONSTRAINT IF EXISTS "files_project_id_deliverable_no_sow_deliverables_project_id_deliverable_no_fk";
--> statement-breakpoint
ALTER TABLE "sow_milestones" DROP CONSTRAINT IF EXISTS "sow_milestones_project_id_project_sow_project_id_fk";
--> statement-breakpoint
ALTER TABLE "tasks" DROP CONSTRAINT IF EXISTS "tasks_project_deliverable_fk";
--> statement-breakpoint
ALTER TABLE "clients" ALTER COLUMN "phone" SET NOT NULL;--> statement-breakpoint
/* 
    Unfortunately in current drizzle-kit version we can't automatically get name for primary key.
    We are working on making it available!

    Meanwhile you can:
        1. Check pk name in your database, by running
            SELECT constraint_name FROM information_schema.table_constraints
            WHERE table_schema = 'public'
                AND table_name = 'sow_milestones'
                AND constraint_type = 'PRIMARY KEY';
        2. Uncomment code below and paste pk name manually
        
    Hope to release this update as soon as possible
*/

ALTER TABLE "sow_milestones" DROP CONSTRAINT "sow_milestones_pkey";--> statement-breakpoint
ALTER TABLE "sow_milestones" ALTER COLUMN "description" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "sow_milestones" ADD CONSTRAINT "sow_milestones_project_id_id_pk" PRIMARY KEY("project_id","id");--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "contact_name" text;--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "secondary_contact_name" text;--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "secondary_email" text;--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "secondary_phone" text;--> statement-breakpoint
ALTER TABLE "files" ADD COLUMN "milestone_id" uuid;--> statement-breakpoint
ALTER TABLE "files" ADD COLUMN "deliverable_id" uuid;--> statement-breakpoint
ALTER TABLE "sow_milestones" ADD COLUMN "title" text NOT NULL;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "milestone_id" uuid;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "deliverable_id" uuid;--> statement-breakpoint
ALTER TABLE "milestone_deliverables" ADD CONSTRAINT "deliverable_milestone_fk" FOREIGN KEY ("project_id","milestone_id") REFERENCES "public"."sow_milestones"("project_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sow" ADD CONSTRAINT "sow_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sow" ADD CONSTRAINT "sow_exec_director_members_id_fk" FOREIGN KEY ("exec_director") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sow" ADD CONSTRAINT "sow_director_ga_members_id_fk" FOREIGN KEY ("director_ga") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sow" ADD CONSTRAINT "sow_exec_manager_members_id_fk" FOREIGN KEY ("exec_manager") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "files" ADD CONSTRAINT "files_project_id_id_unique" UNIQUE("project_id","id");--> statement-breakpoint
ALTER TABLE "sow" ADD CONSTRAINT "sow_signed_file_fk" FOREIGN KEY ("project_id","signed_file_id") REFERENCES "public"."files"("project_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "files" ADD CONSTRAINT "milestone_fk" FOREIGN KEY ("project_id","milestone_id") REFERENCES "public"."sow_milestones"("project_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "files" ADD CONSTRAINT "deliverable_fk" FOREIGN KEY ("project_id","milestone_id","deliverable_id") REFERENCES "public"."milestone_deliverables"("project_id","milestone_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sow_milestones" ADD CONSTRAINT "sow_milestones_project_id_sow_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."sow"("project_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "milestone_fk" FOREIGN KEY ("project_id","milestone_id") REFERENCES "public"."sow_milestones"("project_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "deliverable_fk" FOREIGN KEY ("project_id","milestone_id","deliverable_id") REFERENCES "public"."milestone_deliverables"("project_id","milestone_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "deliverable_files_idx" ON "files" USING btree ("project_id","milestone_id","deliverable_id");--> statement-breakpoint
CREATE INDEX "task_files_idx" ON "files" USING btree ("project_id","task_no");--> statement-breakpoint
CREATE INDEX "task_target_idx" ON "tasks" USING btree ("project_id","milestone_id","deliverable_id");--> statement-breakpoint
ALTER TABLE "files" DROP COLUMN "deliverable_no";--> statement-breakpoint
ALTER TABLE "sow_milestones" DROP COLUMN "milestone";--> statement-breakpoint
ALTER TABLE "sow_milestones" DROP COLUMN "target_start";--> statement-breakpoint
ALTER TABLE "sow_milestones" DROP COLUMN "target_end";--> statement-breakpoint
ALTER TABLE "tasks" DROP COLUMN "deliverable_no";--> statement-breakpoint
ALTER TABLE "files" ADD CONSTRAINT "files_scope_shape" CHECK (
        (
            "files"."scope" IN ('org', 'eboard') 
            AND num_nonnulls("files"."project_id", "files"."milestone_id", "files"."deliverable_id", "files"."task_no") = 0
        ) OR
        (
            "files"."scope" IN ('project', 'sow') 
            AND "files"."project_id" IS NOT NULL 
            AND num_nonnulls("files"."milestone_id", "files"."deliverable_id", "files"."task_no") = 0
        ) OR
        (
            "files"."scope" = 'milestone' 
            AND "files"."project_id" IS NOT NULL 
            AND "files"."milestone_id" IS NOT NULL 
            AND "files"."deliverable_id" IS NULL 
            AND "files"."task_no" IS NULL
        ) OR
        (
            "files"."scope" = 'deliverable' 
            AND "files"."project_id" IS NOT NULL 
            AND "files"."milestone_id" IS NOT NULL 
            AND "files"."deliverable_id" IS NOT NULL 
            AND "files"."task_no" IS NULL
        ) OR
        (
            "files"."scope" = 'task' 
            AND "files"."project_id" IS NOT NULL 
            AND "files"."task_no" IS NOT NULL 
            AND "files"."milestone_id" IS NULL 
            AND "files"."deliverable_id" IS NULL
        )
    );--> statement-breakpoint
ALTER TABLE "files" ADD CONSTRAINT "files_upload_or_link" CHECK (
        (
            "files"."drive_file_id" IS NOT NULL 
            AND "files"."mime_type" IS NOT NULL 
            AND "files"."size_bytes" IS NOT NULL
        ) OR
        (
            "files"."drive_file_id" IS NULL 
            AND "files"."mime_type" IS NULL 
            AND "files"."size_bytes" IS NULL
        )
    );--> statement-breakpoint
ALTER TABLE "files" ADD CONSTRAINT "files_size_positive" CHECK ("files"."size_bytes" IS NULL OR "files"."size_bytes" >= 0);--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "one_parent" CHECK ("tasks"."deliverable_id" IS NULL OR "tasks"."milestone_id" IS NOT NULL);--> statement-breakpoint
DROP TYPE "public"."deliverable_status";