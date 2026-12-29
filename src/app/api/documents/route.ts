import { authorize } from "@/lib/session";
import {
  createDocumentInputSchema,
  documentsService,
} from "@/modules/documents";

export async function GET() {
  const denied = await authorize();
  if (denied) return denied;
  try {
    const documents = await documentsService.listDocuments();

    return Response.json({ data: documents });
  } catch (error) {
    console.error("Failed to list documents", error);

    return Response.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const denied = await authorize();
  if (denied) return denied;
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const result = createDocumentInputSchema.safeParse(body);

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
    const document = await documentsService.createDocument(result.data);

    return Response.json({ data: document }, { status: 201 });
  } catch (error) {
    console.error("Failed to create document", error);

    return Response.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
