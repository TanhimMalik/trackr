import { DEFAULT_FOLLOW_UP_AFTER_DAYS } from "@trackr/domain";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { updatedAt } from "./columns";
import { users } from "./users";

/**
 * Preferences, one row per user, created the first time one is saved or
 * needed.
 */
export const userSettings = pgTable(
  "user_settings",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    followUpRemindersEnabled: boolean("follow_up_reminders_enabled")
      .notNull()
      .default(true),
    followUpAfterDays: integer("follow_up_after_days")
      .notNull()
      .default(DEFAULT_FOLLOW_UP_AFTER_DAYS),
    // Off: the extension only tracks jobs added from its popup.
    autoTrackSupportedSites: boolean("auto_track_supported_sites")
      .notNull()
      .default(true),
    // Off: every update found in email waits for the person to confirm it.
    emailAutoUpdate: boolean("email_auto_update").notNull().default(true),
    // On: only near-certain updates are applied; the rest are asked about.
    emailAskMediumConfidence: boolean("email_ask_medium_confidence")
      .notNull()
      .default(false),
    // On: an email before an assessment is due, where the deployment can send one.
    assessmentRemindersEnabled: boolean("assessment_reminders_enabled")
      .notNull()
      .default(true),
    // Where the person last used Callback, for the dates in those emails.
    timeZone: text("time_zone").notNull().default("UTC"),
    // Follow-up reminders are generated on visits, at most this often; see notifications.
    remindersCheckedAt: timestamp("reminders_checked_at", {
      withTimezone: true,
    }),
    updatedAt: updatedAt(),
  },
  (table) => [
    check(
      "user_settings_follow_up_days_range",
      sql`${table.followUpAfterDays} between 1 and 90`,
    ),
  ],
).enableRLS();
