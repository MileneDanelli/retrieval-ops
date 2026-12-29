import { authorize } from "@/lib/session";
import {
  answerInputSchema,
  answerService,
} from "@/modules/answers";

export async function POST(request: Request) {
  const denied = await authorize();
  if (denied) return denied;
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const result = answerInputSchema.safeParse(body);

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
    const answer = await answerService.answer(result.data);
    return Response.json({ data: answer });
  } catch {
    console.error("Grounded answer request failed");
    return Response.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
