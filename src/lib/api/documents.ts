import { requestData } from "./http";
import type { DocumentRecord } from "./types";

export function listDocuments(signal?: AbortSignal): Promise<DocumentRecord[]> {
  return requestData<DocumentRecord[]>("/api/documents", {
    signal,
    cache: "no-store",
  });
}

export function uploadDocument(file: File): Promise<DocumentRecord> {
  const formData = new FormData();
  formData.set("file", file);

  return requestData<DocumentRecord>("/api/documents/upload", {
    method: "POST",
    body: formData,
  });
}

export function deleteDocument(id: string) {
  return requestData<{ id: string }>(`/api/documents/${id}`, { method: "DELETE" });
}
