ALTER TABLE "members" ADD COLUMN "google_sub" text;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_google_sub_unique" UNIQUE("google_sub");