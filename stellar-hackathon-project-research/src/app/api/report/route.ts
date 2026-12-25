import { getCategoryStats, getEcosystem, getIdeas, getSources, getSubmissions, getTasks } from "@/lib/queries";

export const dynamic = "force-dynamic";

/** Full research report as JSON (handy for feeding an AI coding agent or exporting to docs). */
export async function GET() {
  try {
    const [submissions, categoryStats, ecosystem, ideas, tasks, sources] = await Promise.all([
      getSubmissions(),
      getCategoryStats(),
      getEcosystem(),
      getIdeas(),
      getTasks(),
      getSources(),
    ]);
    return Response.json({
      hackathon: {
        name: "Stellar Hacks: Full Orbit",
        url: "https://dorahacks.io/hackathon/stellar-hacks-full-orbit",
        deadlineUtc: "2026-12-29T20:00:00Z",
        prizePoolUsd: 10000,
        rubric: { workingProduct: 30, innovation: 25, marketFit: 25, codeQuality: 20 },
        buildsSnapshot: 1079,
        hackersSnapshot: 1975,
      },
      winner: ideas.find((i) => i.verdict === "winner") ?? null,
      finalists: ideas.filter((i) => i.verdict === "finalist"),
      ideas,
      categoryStats,
      submissions,
      ecosystem,
      tasks,
      sources,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : "Failed to build report" }, { status: 500 });
  }
}
