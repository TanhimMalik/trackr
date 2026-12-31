import "server-only";
import { and, asc, eq, isNotNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { resumeVersions } from "@/server/db/schema";
import type { Database } from "@/server/db/types";
import {
  DuplicateResumeError,
  NotFoundError,
  ResumeLimitError,
} from "./errors";
import { assertId } from "./ids";

export const MAX_RESUMES = 20;

export type Resume = { id: string; name: string; inUse: boolean };

const resumeNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name the resume.")
    .max(60, "Use at most 60 characters."),
});

const ownedResume = (userId: string, resumeId: string) =>
  and(eq(resumeVersions.id, resumeId), eq(resumeVersions.userId, userId));

/** The resumes the person sends, by name, oldest first. */
export async function listResumes(
  userId: string,
  db: Database = getDb(),
): Promise<Resume[]> {
  const rows = await db
    .select({
      id: resumeVersions.id,
      name: resumeVersions.name,
      inUseSince: resumeVersions.inUseSince,
    })
    .from(resumeVersions)
    .where(eq(resumeVersions.userId, userId))
    .orderBy(asc(resumeVersions.createdAt));
  return rows.map(({ inUseSince, ...resume }) => ({
    ...resume,
    inUse: inUseSince !== null,
  }));
}

const hasName = (name: string) => (resume: Resume) =>
  resume.name.toLowerCase() === name.toLowerCase();

/** Adds a resume. It is put in use when no other one is. */
export async function addResume(
  userId: string,
  input: unknown,
  db: Database = getDb(),
): Promise<Resume> {
  const { name } = resumeNameSchema.parse(input);
  const resumes = await listResumes(userId, db);
  if (resumes.length >= MAX_RESUMES) throw new ResumeLimitError();
  if (resumes.some(hasName(name))) throw new DuplicateResumeError();
  const inUse = !resumes.some((resume) => resume.inUse);
  const [added] = await db
    .insert(resumeVersions)
    .values({ userId, name, inUseSince: inUse ? new Date() : null })
    .returning({ id: resumeVersions.id });
  return { id: added!.id, name, inUse };
}

export async function renameResume(
  userId: string,
  resumeId: string,
  input: unknown,
  db: Database = getDb(),
): Promise<void> {
  assertId(resumeId, "Resume");
  const { name } = resumeNameSchema.parse(input);
  const others = (await listResumes(userId, db)).filter(
    ({ id }) => id !== resumeId,
  );
  if (others.some(hasName(name))) throw new DuplicateResumeError();
  const renamed = await db
    .update(resumeVersions)
    .set({ name })
    .where(ownedResume(userId, resumeId))
    .returning({ id: resumeVersions.id });
  if (renamed.length === 0) throw new NotFoundError("Resume");
}

/** Applications sent from now on get this resume instead of the last one. */
export async function putResumeInUse(
  userId: string,
  resumeId: string,
  db: Database = getDb(),
): Promise<Resume> {
  assertId(resumeId, "Resume");
  return db.transaction(async (tx) => {
    await tx
      .update(resumeVersions)
      .set({ inUseSince: null })
      .where(
        and(
          eq(resumeVersions.userId, userId),
          isNotNull(resumeVersions.inUseSince),
        ),
      );
    const [resume] = await tx
      .update(resumeVersions)
      .set({ inUseSince: new Date() })
      .where(ownedResume(userId, resumeId))
      .returning({ id: resumeVersions.id, name: resumeVersions.name });
    if (!resume) throw new NotFoundError("Resume");
    return { ...resume, inUse: true };
  });
}

/** Forgets a resume. Applications sent with it stay, with none recorded. */
export async function deleteResume(
  userId: string,
  resumeId: string,
  db: Database = getDb(),
): Promise<void> {
  assertId(resumeId, "Resume");
  const deleted = await db
    .delete(resumeVersions)
    .where(ownedResume(userId, resumeId))
    .returning({ id: resumeVersions.id });
  if (deleted.length === 0) throw new NotFoundError("Resume");
}
