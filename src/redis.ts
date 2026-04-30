import { Redis } from "ioredis";

const DEFAULT_REDIS_URL = "redis://127.0.0.1:6379";

export const redis = new Redis(process.env.REDIS_URL || DEFAULT_REDIS_URL, {
  maxRetriesPerRequest: 1
});

redis.on("connect", () => {
  console.log("Redis connection established");
});

redis.on("ready", () => {
  console.log("Redis client ready");
});

redis.on("error", (error) => {
  console.error("Redis client error", error);
});
