import type { JobsOptions } from "bullmq";

export const ingestionJobOptions = {
  attempts: 3,
  backoff: {
    type: "exponential",
    delay: 1_000,
  },
  removeOnComplete: {
    age: 60 * 60,
    count: 100,
  },
  removeOnFail: {
    age: 24 * 60 * 60,
    count: 500,
  },
} satisfies JobsOptions;
