import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { Redis } from "@upstash/redis";
import type { AlertCondition } from "@/lib/store/alerts-store";

/** A caución alert kept on the server, so it fires with every browser closed */
export interface ServerCaucionAlert {
  id: string;
  /** CAUCION-<currency>-<days> */
  symbol: string;
  condition: AlertCondition;
  targetPrice: number;
  email: string;
  createdAt: number;
  triggeredAt: number | null;
  /** TNA that fired the alert */
  triggeredRate?: number;
  /** Last failed email attempt, kept so the panel can show why nothing arrived */
  lastError?: string;
}

const KEY = "caucion-alerts";

interface Store {
  all(): Promise<ServerCaucionAlert[]>;
  put(a: ServerCaucionAlert): Promise<void>;
  remove(id: string): Promise<void>;
}

function redisStore(redis: Redis): Store {
  return {
    async all() {
      const map = await redis.hgetall<Record<string, ServerCaucionAlert>>(KEY);
      return Object.values(map ?? {}).sort((a, b) => a.createdAt - b.createdAt);
    },
    async put(a) {
      await redis.hset(KEY, { [a.id]: a });
    },
    async remove(id) {
      await redis.hdel(KEY, id);
    },
  };
}

// Only for `npm run dev` without Upstash: lost on restart, never used in production
const g = globalThis as unknown as { __caucionAlerts?: Map<string, ServerCaucionAlert> };
function memoryStore(): Store {
  const map = (g.__caucionAlerts ??= new Map());
  return {
    async all() {
      return [...map.values()].sort((a, b) => a.createdAt - b.createdAt);
    },
    async put(a) {
      map.set(a.id, a);
    },
    async remove(id) {
      map.delete(id);
    },
  };
}

/** The store, or null when the server has no Upstash credentials (and isn't a dev server) */
export function getStore(): Store | null {
  // The Vercel Upstash integration names them KV_*; a manual setup uses UPSTASH_REDIS_REST_*
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return redisStore(new Redis({ url, token }));
  return process.env.NODE_ENV === "production" ? null : memoryStore();
}

export function newAlert(
  a: Pick<ServerCaucionAlert, "symbol" | "condition" | "targetPrice" | "email">,
): ServerCaucionAlert {
  return { ...a, id: randomUUID(), createdAt: Date.now(), triggeredAt: null };
}

/**
 * Every request must carry ALERTS_TOKEN: the alerts hold email addresses, and an open endpoint
 * would let anyone make this server email arbitrary people.
 */
export function checkToken(given: string | null): "ok" | "missing-config" | "denied" {
  const expected = process.env.ALERTS_TOKEN;
  if (!expected) return "missing-config";
  if (!given) return "denied";
  const h = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(given), h(expected)) ? "ok" : "denied";
}
