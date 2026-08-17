import { createHash } from "node:crypto";

import type { VectorPoint } from "@/infrastructure/vector-store";

import type { DocumentChunk } from "./chunking";

function deterministicPointId(documentId: string, chunkIndex: number): string {
  const bytes = createHash("sha256")
    .update(`${documentId}:${chunkIndex}`)
    .digest()
    .subarray(0, 16);

  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x80;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;

  const hex = bytes.toString("hex");

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

export function mapChunksToVectorPoints(
  documentId: string,
  chunks: DocumentChunk[],
  embeddings: number[][],
): VectorPoint[] {
  if (chunks.length !== embeddings.length) {
    throw new Error(
      `Cannot map ${chunks.length} chunks to ${embeddings.length} embeddings`,
    );
  }

  return chunks.map((chunk, index) => {
    const vector = embeddings[index];

    if (!vector) {
      throw new Error(`Missing embedding for chunk ${chunk.index}`);
    }

    return {
      id: deterministicPointId(documentId, chunk.index),
      vector,
      payload: {
        documentId,
        chunkIndex: chunk.index,
        content: chunk.content,
        ...(chunk.metadata?.page === undefined
          ? {}
          : { page: chunk.metadata.page }),
      },
    };
  });
}
