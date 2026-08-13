import {
  documentsService,
  uploadDocumentInputSchema,
} from "@/modules/documents";

export const runtime = "nodejs";

export async function POST(request: Request) {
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
    console.error("Failed to upload document", error);

    return Response.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
