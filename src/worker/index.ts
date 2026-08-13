import { Worker } from "bullmq";

import { closeDatabase } from "@/infrastructure/database";
import { createWorkerRedisConnection } from "@/infrastructure/redis";
import { documentsService } from "@/modules/documents";
import {
  DOCUMENT_INGESTION_QUEUE_NAME,
  type DocumentIngestionJobData,
} from "@/modules/ingestion";

const connection = createWorkerRedisConnection();
const worker = new Worker<DocumentIngestionJobData>(
  DOCUMENT_INGESTION_QUEUE_NAME,
  async (job) => {
    const { documentId } = job.data;

    try {
      await documentsService.getDocumentById(documentId);
      await documentsService.markDocumentProcessing(documentId);
      console.info(`Document ingestion started: ${documentId}`);

      await new Promise((resolve) => setTimeout(resolve, 250));

      await documentsService.markDocumentIndexed(documentId);
      console.info(`Document ingestion completed: ${documentId}`);
    } catch (error) {
      try {
        await documentsService.markDocumentFailed(documentId);
      } catch (statusError) {
        console.error(
          `Could not mark document ${documentId} as failed`,
          statusError,
        );
      }

      console.error(`Document ingestion failed: ${documentId}`, error);
      throw error;
    }
  },
  { connection },
);

worker.on("failed", (job, error) => {
  console.error(
    `Ingestion job ${job?.id ?? "unknown"} failed on attempt ${job?.attemptsMade ?? 0}`,
    error,
  );
});

worker.on("error", (error) => {
  console.error("Document ingestion worker error", error);
});

console.info("Document ingestion worker started");

let isShuttingDown = false;

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;
  console.info(`Received ${signal}; shutting down ingestion worker`);

  try {
    await worker.close();

    if (connection.status !== "end") {
      await connection.quit();
    }

    await closeDatabase();
  } catch (error) {
    console.error("Failed to shut down the ingestion worker cleanly", error);
    process.exitCode = 1;
  }
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));
