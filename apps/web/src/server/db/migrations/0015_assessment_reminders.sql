ALTER TYPE "public"."notification_type" ADD VALUE 'ASSESSMENT_DUE' BEFORE 'INTERVIEW_SCHEDULED';--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "assessment_reminders_enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "time_zone" text DEFAULT 'UTC' NOT NULL;