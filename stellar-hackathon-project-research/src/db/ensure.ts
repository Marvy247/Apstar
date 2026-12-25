import { sql } from "drizzle-orm";
import { db } from "@/db";
import { ecosystem, ideas, sources, submissions, tasks } from "@/db/schema";
import {
  ecosystemSeeds,
  ideaSeeds,
  sourceSeeds,
  submissionSeeds,
  taskSeeds,
} from "@/db/seed-data";

const globalForEnsure = globalThis as typeof globalThis & {
  __fullOrbitEnsure?: Promise<void>;
};

async function createTables() {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS submissions (
      id serial PRIMARY KEY,
      name text NOT NULL,
      category text NOT NULL,
      scope text NOT NULL,
      summary text NOT NULL,
      stellar_tech jsonb NOT NULL DEFAULT '[]'::jsonb,
      quality text NOT NULL,
      threat text NOT NULL,
      repo_url text,
      notes text
    )`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS ecosystem (
      id serial PRIMARY KEY,
      area text NOT NULL,
      name text NOT NULL,
      what_it_does text NOT NULL,
      maturity text NOT NULL,
      availability text NOT NULL,
      build_with text NOT NULL,
      limitations text NOT NULL,
      opportunity text NOT NULL,
      source_url text
    )`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS ideas (
      id serial PRIMARY KEY,
      rank integer NOT NULL,
      name text NOT NULL,
      category text NOT NULL,
      one_liner text NOT NULL,
      problem text NOT NULL,
      customer text NOT NULL,
      solution text NOT NULL,
      why_stellar text NOT NULL,
      stellar_tech jsonb NOT NULL DEFAULT '[]'::jsonb,
      competitors text NOT NULL,
      hackathon_overlap text NOT NULL,
      differentiation text NOT NULL,
      revenue text NOT NULL,
      complexity text NOT NULL,
      hackathon_scope text NOT NULL,
      unconventional boolean NOT NULL DEFAULT false,
      score_feasibility integer NOT NULL,
      score_innovation integer NOT NULL,
      score_market integer NOT NULL,
      score_stellar integer NOT NULL,
      score_tech_diff integer NOT NULL,
      score_demo integer NOT NULL,
      score_code integer NOT NULL,
      total integer NOT NULL,
      verdict text NOT NULL,
      rationale text NOT NULL
    )`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS tasks (
      id serial PRIMARY KEY,
      day text NOT NULL,
      sort_order integer NOT NULL,
      title text NOT NULL,
      detail text NOT NULL,
      track text NOT NULL,
      hours integer NOT NULL,
      priority text NOT NULL,
      done boolean NOT NULL DEFAULT false
    )`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS sources (
      id serial PRIMARY KEY,
      title text NOT NULL,
      url text NOT NULL,
      topic text NOT NULL,
      note text
    )`);
}

async function seedIfEmpty() {
  const [{ count: subCount }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(submissions);
  if (subCount === 0) {
    await db.insert(submissions).values(
      submissionSeeds.map((s) => ({
        name: s.name,
        category: s.category,
        scope: s.scope,
        summary: s.summary,
        stellarTech: s.stellarTech,
        quality: s.quality,
        threat: s.threat,
        repoUrl: s.repoUrl ?? null,
        notes: s.notes ?? null,
      })),
    );
  }

  const [{ count: ecoCount }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(ecosystem);
  if (ecoCount === 0) {
    await db.insert(ecosystem).values(
      ecosystemSeeds.map((e) => ({
        area: e.area,
        name: e.name,
        whatItDoes: e.whatItDoes,
        maturity: e.maturity,
        availability: e.availability,
        buildWith: e.buildWith,
        limitations: e.limitations,
        opportunity: e.opportunity,
        sourceUrl: e.sourceUrl ?? null,
      })),
    );
  }

  const [{ count: ideaCount }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(ideas);
  if (ideaCount === 0) {
    await db.insert(ideas).values(
      ideaSeeds.map((i) => {
        const [f, inn, m, st, td, d, c] = i.scores;
        return {
          rank: i.rank,
          name: i.name,
          category: i.category,
          oneLiner: i.oneLiner,
          problem: i.problem,
          customer: i.customer,
          solution: i.solution,
          whyStellar: i.whyStellar,
          stellarTech: i.stellarTech,
          competitors: i.competitors,
          hackathonOverlap: i.hackathonOverlap,
          differentiation: i.differentiation,
          revenue: i.revenue,
          complexity: i.complexity,
          hackathonScope: i.hackathonScope,
          unconventional: i.unconventional,
          scoreFeasibility: f,
          scoreInnovation: inn,
          scoreMarket: m,
          scoreStellar: st,
          scoreTechDiff: td,
          scoreDemo: d,
          scoreCode: c,
          total: f + inn + m + st + td + d + c,
          verdict: i.verdict,
          rationale: i.rationale,
        };
      }),
    );
  }

  const [{ count: taskCount }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(tasks);
  if (taskCount === 0) {
    await db.insert(tasks).values(
      taskSeeds.map((t, idx) => ({
        day: t.day,
        sortOrder: idx,
        title: t.title,
        detail: t.detail,
        track: t.track,
        hours: t.hours,
        priority: t.priority,
        done: false,
      })),
    );
  }

  const [{ count: srcCount }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(sources);
  if (srcCount === 0) {
    await db.insert(sources).values(
      sourceSeeds.map((s) => ({
        title: s.title,
        url: s.url,
        topic: s.topic,
        note: s.note ?? null,
      })),
    );
  }
}

/** Ensures tables exist and the research database is seeded. Safe to call on every request. */
export function ensureDatabase(): Promise<void> {
  if (!globalForEnsure.__fullOrbitEnsure) {
    globalForEnsure.__fullOrbitEnsure = (async () => {
      await createTables();
      await seedIfEmpty();
    })().catch((err) => {
      // Allow a retry on the next request if bootstrap failed (e.g. DB not ready yet).
      globalForEnsure.__fullOrbitEnsure = undefined;
      throw err;
    });
  }
  return globalForEnsure.__fullOrbitEnsure;
}
