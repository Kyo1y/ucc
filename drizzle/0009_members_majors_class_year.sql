ALTER TABLE "members" ADD COLUMN "majors" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "members" ADD COLUMN "class_year" integer;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_majors_max_two" CHECK (cardinality("members"."majors") <= 2);