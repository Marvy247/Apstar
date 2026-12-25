import { asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { ensureDatabase } from "@/db/ensure";
import { ecosystem, ideas, sources, submissions, tasks } from "@/db/schema";

export async function getSubmissions(category?: string) {
  await ensureDatabase();
  const rows = category
    ? await db.select().from(submissions).where(eq(submissions.category, category)).orderBy(asc(submissions.category), asc(submissions.name))
    : await db.select().from(submissions).orderBy(asc(submissions.category), asc(submissions.name));
  return rows;
}

export type CategoryStat = {
  category: string;
  hackathon: number;
  ecosystem: number;
  direct: number;
  adjacent: number;
  total: number;
};

export async function getCategoryStats(): Promise<CategoryStat[]> {
  await ensureDatabase();
  const rows = await db
    .select({
      category: submissions.category,
      hackathon: sql<number>`sum(case when ${submissions.scope} = 'hackathon' then 1 else 0 end)::int`,
      ecosystem: sql<number>`sum(case when ${submissions.scope} <> 'hackathon' then 1 else 0 end)::int`,
      direct: sql<number>`sum(case when ${submissions.threat} = 'direct' then 1 else 0 end)::int`,
      adjacent: sql<number>`sum(case when ${submissions.threat} = 'adjacent' then 1 else 0 end)::int`,
      total: sql<number>`count(*)::int`,
    })
    .from(submissions)
    .groupBy(submissions.category)
    .orderBy(desc(sql`count(*)`));
  return rows;
}

export async function getEcosystem() {
  await ensureDatabase();
  return db.select().from(ecosystem).orderBy(asc(ecosystem.id));
}

export async function getIdeas() {
  await ensureDatabase();
  return db.select().from(ideas).orderBy(desc(ideas.total), asc(ideas.rank));
}

export async function getTasks() {
  await ensureDatabase();
  return db.select().from(tasks).orderBy(asc(tasks.sortOrder));
}

export async function setTaskDone(id: number, done: boolean) {
  await ensureDatabase();
  const [row] = await db.update(tasks).set({ done }).where(eq(tasks.id, id)).returning();
  return row ?? null;
}

export async function getSources() {
  await ensureDatabase();
  return db.select().from(sources).orderBy(asc(sources.topic), asc(sources.id));
}

export async function getOverview() {
  await ensureDatabase();
  const [subs] = await db.select({ count: sql<number>`count(*)::int` }).from(submissions);
  const [hack] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(submissions)
    .where(eq(submissions.scope, "hackathon"));
  const [ideaCount] = await db.select({ count: sql<number>`count(*)::int` }).from(ideas);
  const [taskTotals] = await db
    .select({
      total: sql<number>`count(*)::int`,
      done: sql<number>`sum(case when ${tasks.done} then 1 else 0 end)::int`,
      hours: sql<number>`sum(${tasks.hours})::int`,
    })
    .from(tasks);
  const [srcCount] = await db.select({ count: sql<number>`count(*)::int` }).from(sources);
  return {
    submissions: subs.count,
    hackathonSubmissions: hack.count,
    ideas: ideaCount.count,
    tasks: taskTotals,
    sources: srcCount.count,
  };
}
