import { Card, PageTitle } from "@/components/ui";
import { getTasks } from "@/lib/queries";
import { TaskList } from "./TaskList";

export const dynamic = "force-dynamic";

export default async function PlanPage() {
  const tasks = await getTasks();
  return (
    <div className="space-y-8">
      <PageTitle
        title="Execution plan: Dec 25 → Dec 29, 20:00 UTC"
        subtitle="Roughly 4.5 days (~50 working hours). Priorities protect the 30-point working-product criterion: P0 tasks ship a complete, verifiable repo lifecycle before any P1/P2 work starts. Task state is persisted in PostgreSQL."
      />
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <h3 className="font-semibold text-white">Guardrails</h3>
          <ul className="mt-2 list-disc pl-5 text-sm text-slate-300">
            <li>Contracts first; UI consumes generated bindings.</li>
            <li>Every feature ends with a testnet tx hash in evidence.json.</li>
            <li>Freeze scope at end of Day 2; Day 3 is polish, Day 4 is proof.</li>
          </ul>
        </Card>
        <Card>
          <h3 className="font-semibold text-white">Cut list (if behind)</h3>
          <ul className="mt-2 list-disc pl-5 text-sm text-slate-300">
            <li>Drop roll() before margin calls.</li>
            <li>Drop issuer console UI; keep CLI script for authorization.</li>
            <li>Drop transparency page; keep README link to RedStone feeds.</li>
          </ul>
        </Card>
        <Card>
          <h3 className="font-semibold text-white">Never cut</h3>
          <ul className="mt-2 list-disc pl-5 text-sm text-slate-300">
            <li>Atomic open, close, default — the core claim.</li>
            <li>Verify page + evidence + tests + CI.</li>
            <li>Honest limitations section.</li>
          </ul>
        </Card>
      </div>
      <TaskList initialTasks={tasks} />
    </div>
  );
}
