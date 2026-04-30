import { Redis } from "ioredis";

const DEFAULT_REDIS_URL = "redis://127.0.0.1:6379";

const redisUrl =
  process.env.REDIS_URL ||
  `redis://${process.env.REDIS_HOST || "127.0.0.1"}:${process.env.REDIS_PORT || "6379"}`;

export const redis = new Redis(redisUrl || DEFAULT_REDIS_URL, {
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
