import { Queue } from "bullmq";

import { createQueueRedisConnection } from "@/infrastructure/redis";

import { ingestionJobOptions } from "./ingestion.config";
import {
  DOCUMENT_INGESTION_JOB_NAME,
  DOCUMENT_INGESTION_QUEUE_NAME,
  type DocumentIngestionJobData,
  type IngestionQueue,
} from "./ingestion.types";

class BullMqIngestionQueue implements IngestionQueue {
  private connection?: ReturnType<typeof createQueueRedisConnection>;
  private queue?: Queue<
    DocumentIngestionJobData,
    void,
    typeof DOCUMENT_INGESTION_JOB_NAME
  >;

  async enqueue(data: DocumentIngestionJobData): Promise<void> {
    await this.getQueue().add(DOCUMENT_INGESTION_JOB_NAME, data, {
      ...ingestionJobOptions,
      jobId: data.documentId,
    });
  }

  async close(): Promise<void> {
    await this.queue?.close();

    if (this.connection && this.connection.status !== "end") {
      await this.connection.quit();
    }
  }

  private getQueue() {
    if (!this.connection) {
      this.connection = createQueueRedisConnection();
    }

    if (!this.queue) {
      this.queue = new Queue<
        DocumentIngestionJobData,
        void,
        typeof DOCUMENT_INGESTION_JOB_NAME
      >(DOCUMENT_INGESTION_QUEUE_NAME, { connection: this.connection });
    }

    return this.queue;
  }
}

export const ingestionQueue = new BullMqIngestionQueue();
