import Redis from "ioredis";
import { env } from "../../config/env.js";

class RedisClient extends Redis {
  private connected = false;

  async connect(): Promise<void> {
    if (this.connected) return;
    await new Promise<void>((resolve, reject) => {
      this.once("ready", resolve);
      this.once("error", reject);
    });
    this.connected = true;
  }
}

export const redis = new RedisClient(env.REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: 3,
  retryStrategy: (times) => Math.min(times * 100, 3000),
});
