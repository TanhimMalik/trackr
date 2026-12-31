import { sql } from "drizzle-orm";
import {
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { createdAt } from "./columns";
import { users } from "./users";

export const resumeVersions = pgTable(
  "resume_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    // Path in a private storage bucket, served through signed URLs.
    storagePath: text("storage_path"),
    originalFilename: text("original_filename"),
    // Set on the one resume in use: applications sent from then on get it.
    inUseSince: timestamp("in_use_since", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (table) => [
    index("resume_versions_user_idx").on(table.userId),
    uniqueIndex("resume_versions_user_in_use_unique")
      .on(table.userId)
      .where(sql`${table.inUseSince} is not null`),
  ],
).enableRLS();
