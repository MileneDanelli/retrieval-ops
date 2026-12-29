import { authorize } from "@/lib/session";
import {
  DocumentNotFoundError,
  documentIdSchema,
  documentsService,
} from "@/modules/documents";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await authorize();
  if (denied) return denied;
  const { id } = await params;
  const result = documentIdSchema.safeParse(id);

  if (!result.success) {
    return Response.json(
      { error: "Document id must be a valid UUID" },
      { status: 400 },
    );
  }

  try {
    const document = await documentsService.getDocumentById(result.data);

    return Response.json({ data: document });
  } catch (error) {
    if (error instanceof DocumentNotFoundError) {
      return Response.json({ error: "Document not found" }, { status: 404 });
    }

    console.error("Failed to get document", error);

    return Response.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
