ALTER TABLE "google_connection" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "google_connection" CASCADE;--> statement-breakpoint
ALTER TABLE "members" ADD COLUMN "google_permission_id" text;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_google_permission_id_unique" UNIQUE("google_permission_id");