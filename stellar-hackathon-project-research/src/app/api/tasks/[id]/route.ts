import { setTaskDone } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const taskId = Number(id);
  if (!Number.isInteger(taskId) || taskId <= 0) {
    return Response.json({ error: "Invalid task id" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const done = (body as { done?: unknown })?.done;
  if (typeof done !== "boolean") {
    return Response.json({ error: "`done` must be a boolean" }, { status: 400 });
  }

  try {
    const row = await setTaskDone(taskId, done);
    if (!row) return Response.json({ error: "Task not found" }, { status: 404 });
    return Response.json({ task: row });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Failed to update task" },
      { status: 500 },
    );
  }
}
