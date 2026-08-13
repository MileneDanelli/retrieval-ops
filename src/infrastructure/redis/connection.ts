import IORedis from "ioredis";

function getRedisUrl(): string {
  const redisUrl = process.env.REDIS_URL;

  if (!redisUrl) {
    throw new Error("REDIS_URL is not configured");
  }

  return redisUrl;
}

export function createQueueRedisConnection(): IORedis {
  return new IORedis(getRedisUrl(), {
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
  });
}

export function createWorkerRedisConnection(): IORedis {
  return new IORedis(getRedisUrl(), {
    maxRetriesPerRequest: null,
  });
}
