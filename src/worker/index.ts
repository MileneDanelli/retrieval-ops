import { Worker } from "bullmq";

import { closeDatabase } from "@/infrastructure/database";
import { createWorkerRedisConnection } from "@/infrastructure/redis";
import {
  DOCUMENT_INGESTION_QUEUE_NAME,
  documentIngestionService,
  type DocumentIngestionJobData,
} from "@/modules/ingestion";

const connection = createWorkerRedisConnection();
const worker = new Worker<DocumentIngestionJobData>(
  DOCUMENT_INGESTION_QUEUE_NAME,
  async (job) => {
    const { documentId } = job.data;

    try {
      console.info(`Document ingestion started: ${documentId}`);
      const finalAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
      const metrics = await documentIngestionService.ingest(documentId, finalAttempt);
      console.info("Document ingestion completed", metrics);
    } catch (error) {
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
