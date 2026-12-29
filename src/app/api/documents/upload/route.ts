import { authorize } from "@/lib/session";
import {
  DocumentIngestionEnqueueError,
  documentsService,
  uploadDocumentInputSchema,
} from "@/modules/documents";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const denied = await authorize();
  if (denied) return denied;
  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return Response.json(
      { error: "Invalid multipart form data" },
      { status: 400 },
    );
  }

  const fields = [...formData.keys()];

  if (fields.length !== 1 || fields[0] !== "file") {
    return Response.json(
      { error: 'Upload exactly one file using the field "file"' },
      { status: 400 },
    );
  }

  const result = uploadDocumentInputSchema.safeParse({
    file: formData.get("file"),
  });

  if (!result.success) {
    return Response.json(
      {
        error: "Invalid upload",
        details: result.error.issues.map((issue) => issue.message),
      },
      { status: 400 },
    );
  }

  try {
    const document = await documentsService.uploadDocument(result.data);

    return Response.json({ data: document }, { status: 201 });
  } catch (error) {
    if (error instanceof DocumentIngestionEnqueueError) {
      console.error("Failed to enqueue document ingestion", error);

      return Response.json(
        {
          error:
            "The document was stored but could not be queued for ingestion",
        },
        { status: 503 },
      );
    }

    console.error("Failed to upload document", error);

    return Response.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
