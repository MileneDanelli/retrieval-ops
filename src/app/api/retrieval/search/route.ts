import { authorize } from "@/lib/session";
import {
  retrievalSearchInputSchema,
  retrievalService,
} from "@/modules/retrieval";

export async function POST(request: Request) {
  const denied = await authorize();
  if (denied) return denied;
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const result = retrievalSearchInputSchema.safeParse(body);

  if (!result.success) {
    return Response.json(
      {
        error: "Invalid request body",
        details: result.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  try {
    const results = await retrievalService.search(result.data);

    return Response.json({ data: results });
  } catch (error) {
    console.error("Semantic retrieval failed", error);

    return Response.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
