import net from "net";

type RedisValue = string | number;

type RedisConfig = {
  host: string;
  port: number;
  password?: string;
  db?: number;
};

const DEFAULT_REDIS_URL = "redis://127.0.0.1:6379";

const parseRedisUrl = (redisUrl: string): RedisConfig => {
  const url = new URL(redisUrl);

  return {
    host: url.hostname || "127.0.0.1",
    port: Number(url.port || "6379"),
    password: url.password || undefined,
    db: url.pathname && url.pathname !== "/" ? Number(url.pathname.slice(1)) : undefined
  };
};

const encodeCommand = (parts: RedisValue[]): string =>
  `*${parts.length}\r\n${parts
    .map((part) => {
      const value = String(part);
      return `$${Buffer.byteLength(value)}\r\n${value}\r\n`;
    })
    .join("")}`;

const readBulkString = (payload: string): string | null => {
  const firstLineEnd = payload.indexOf("\r\n");
  const length = Number(payload.slice(1, firstLineEnd));

  if (length === -1) {
    return null;
  }

  return payload.slice(firstLineEnd + 2, firstLineEnd + 2 + length);
};

const readInteger = (payload: string): number => {
  const firstLineEnd = payload.indexOf("\r\n");
  return Number(payload.slice(1, firstLineEnd));
};

const parseResponse = (payload: string): string | number | null => {
  if (!payload) {
    throw new Error("Empty Redis response.");
  }

  const type = payload[0];

  if (type === "+") {
    return payload.slice(1, payload.indexOf("\r\n"));
  }

  if (type === "$") {
    return readBulkString(payload);
  }

  if (type === ":") {
    return readInteger(payload);
  }

  if (type === "-") {
    const message = payload.slice(1, payload.indexOf("\r\n"));
    throw new Error(`Redis error: ${message}`);
  }

  throw new Error(`Unsupported Redis response type: ${type}`);
};

class RedisClient {
  private readonly config: RedisConfig;

  constructor(redisUrl: string) {
    this.config = parseRedisUrl(redisUrl);
  }

  private async send(parts: RedisValue[]): Promise<string | number | null> {
    return new Promise((resolve, reject) => {
      const socket = net.createConnection({
        host: this.config.host,
        port: this.config.port
      });

      let buffer = "";
      let handshakeComplete = !this.config.password && this.config.db === undefined;
      let authPending = Boolean(this.config.password);
      let selectPending = this.config.db !== undefined;

      socket.setEncoding("utf8");
      socket.setTimeout(5000);

      socket.on("connect", () => {
        if (authPending && this.config.password) {
          socket.write(encodeCommand(["AUTH", this.config.password]));
          return;
        }

        if (selectPending && this.config.db !== undefined) {
          socket.write(encodeCommand(["SELECT", this.config.db]));
          return;
        }

        socket.write(encodeCommand(parts));
      });

      socket.on("data", (chunk) => {
        buffer += chunk;

        if (!buffer.endsWith("\r\n")) {
          return;
        }

        try {
          if (!handshakeComplete) {
            parseResponse(buffer);
            buffer = "";

            if (authPending && selectPending && this.config.db !== undefined) {
              authPending = false;
              socket.write(encodeCommand(["SELECT", this.config.db]));
              return;
            }

            authPending = false;
            selectPending = false;
            handshakeComplete = true;
            socket.write(encodeCommand(parts));
            return;
          }

          const response = parseResponse(buffer);
          socket.end();
          resolve(response);
        } catch (error) {
          socket.destroy();
          reject(error);
        }
      });

      socket.on("error", (error) => {
        reject(error);
      });

      socket.on("timeout", () => {
        socket.destroy(new Error("Redis connection timed out."));
      });
    });
  }

  async get(key: string): Promise<string | null> {
    const response = await this.send(["GET", key]);
    return typeof response === "string" ? response : null;
  }

  async setEx(key: string, ttlSeconds: number, value: string): Promise<void> {
    await this.send(["SETEX", key, ttlSeconds, value]);
  }

  async del(key: string): Promise<void> {
    await this.send(["DEL", key]);
  }
}

export const redis = new RedisClient(process.env.REDIS_URL || DEFAULT_REDIS_URL);
