import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
} from "drizzle-orm/pg-core";

/** Competitive-intelligence database: inspected Full Orbit submissions + ecosystem incumbents. */
export const submissions = pgTable("submissions", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  scope: text("scope").notNull(), // "hackathon" | "ecosystem" | "other-chain"
  summary: text("summary").notNull(),
  stellarTech: jsonb("stellar_tech").$type<string[]>().notNull().default([]),
  quality: text("quality").notNull(), // strong | medium | weak | unknown
  threat: text("threat").notNull(), // direct | adjacent | none
  repoUrl: text("repo_url"),
  notes: text("notes"),
});

/** Ecosystem technology research entries. */
export const ecosystem = pgTable("ecosystem", {
  id: serial("id").primaryKey(),
  area: text("area").notNull(),
  name: text("name").notNull(),
  whatItDoes: text("what_it_does").notNull(),
  maturity: text("maturity").notNull(), // mainnet | testnet | preview | experimental
  availability: text("availability").notNull(),
  buildWith: text("build_with").notNull(),
  limitations: text("limitations").notNull(),
  opportunity: text("opportunity").notNull(),
  sourceUrl: text("source_url"),
});

/** The 15 researched project concepts and their judge-style scores. */
export const ideas = pgTable("ideas", {
  id: serial("id").primaryKey(),
  rank: integer("rank").notNull(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  oneLiner: text("one_liner").notNull(),
  problem: text("problem").notNull(),
  customer: text("customer").notNull(),
  solution: text("solution").notNull(),
  whyStellar: text("why_stellar").notNull(),
  stellarTech: jsonb("stellar_tech").$type<string[]>().notNull().default([]),
  competitors: text("competitors").notNull(),
  hackathonOverlap: text("hackathon_overlap").notNull(),
  differentiation: text("differentiation").notNull(),
  revenue: text("revenue").notNull(),
  complexity: text("complexity").notNull(),
  hackathonScope: text("hackathon_scope").notNull(),
  unconventional: boolean("unconventional").notNull().default(false),
  scoreFeasibility: integer("score_feasibility").notNull(), // /20
  scoreInnovation: integer("score_innovation").notNull(), // /25
  scoreMarket: integer("score_market").notNull(), // /20
  scoreStellar: integer("score_stellar").notNull(), // /15
  scoreTechDiff: integer("score_tech_diff").notNull(), // /10
  scoreDemo: integer("score_demo").notNull(), // /5
  scoreCode: integer("score_code").notNull(), // /5
  total: integer("total").notNull(),
  verdict: text("verdict").notNull(), // winner | finalist | viable | reject
  rationale: text("rationale").notNull(),
});

/** Interactive execution plan (Dec 25 -> Dec 29 20:00 UTC). */
export const tasks = pgTable("tasks", {
  id: serial("id").primaryKey(),
  day: text("day").notNull(),
  sortOrder: integer("sort_order").notNull(),
  title: text("title").notNull(),
  detail: text("detail").notNull(),
  track: text("track").notNull(), // contracts | backend | frontend | docs | demo | ops
  hours: integer("hours").notNull(),
  priority: text("priority").notNull(), // P0 | P1 | P2
  done: boolean("done").notNull().default(false),
});

/** Source references. */
export const sources = pgTable("sources", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  url: text("url").notNull(),
  topic: text("topic").notNull(),
  note: text("note"),
});

export type Submission = typeof submissions.$inferSelect;
export type EcosystemEntry = typeof ecosystem.$inferSelect;
export type Idea = typeof ideas.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type Source = typeof sources.$inferSelect;
