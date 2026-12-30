import { authorize } from "@/lib/session";
import {
  DocumentNotFoundError,
  documentIdSchema,
  documentsService,
} from "@/modules/documents";

async function handleDocument(
  request: Request,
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
    if (request.method === "DELETE") {
      const result = await documentsService.deleteDocument(id);
      if (result === "busy") {
        return Response.json({ error: "Wait for indexing to finish before deleting this document." }, { status: 409 });
      }
      return Response.json({ data: { id } });
    }
    const document = await documentsService.getDocumentById(result.data);

    return Response.json({ data: document });
  } catch (error) {
    if (error instanceof DocumentNotFoundError) {
      return Response.json({ error: "Document not found" }, { status: 404 });
    }

    console.error("Document request failed", request.method, error);

    return Response.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

export { handleDocument as GET, handleDocument as DELETE };
