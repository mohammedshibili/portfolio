/**
 * Conservative zero-cost free-tier rate limiter for `/api/chat`.
 *
 * NOTE ON DEPLOYMENT BEHAVIOR:
 * - In local dev and within warm Vercel serverless instances, in-memory tracking
 *   provides best-effort per-minute, per-visitor daily, global daily, and concurrent
 *   generation locks.
 * - Because serverless isolates do not share RAM across instances or cold starts,
 *   optional free-tier Upstash Redis REST env vars (`UPSTASH_REDIS_REST_URL` and
 *   `UPSTASH_REDIS_REST_TOKEN`) can be configured if strict global multi-instance
 *   persistence is needed later, without installing extra paid services.
 */

export interface RateLimitConfig {
  dailyGlobalLimit: number;
  visitorDailyLimit: number;
  visitorMinuteLimit: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  reason?: 'minute_limit' | 'visitor_daily_limit' | 'global_daily_limit' | 'concurrent_request';
  retryAfterSec?: number;
}

interface CounterBucket {
  count: number;
  resetAt: number;
}

const g = globalThis as unknown as {
  __askShibiliRateState?: {
    globalDaily: CounterBucket;
    visitorDaily: Map<string, CounterBucket>;
    visitorMinute: Map<string, CounterBucket>;
    activeVisitors: Map<string, number>;
    recentPayloads: Map<string, { at: number }>;
  };
};

function getStore() {
  if (!g.__askShibiliRateState) {
    const now = Date.now();
    g.__askShibiliRateState = {
      globalDaily: { count: 0, resetAt: now + 86_400_000 },
      visitorDaily: new Map(),
      visitorMinute: new Map(),
      activeVisitors: new Map(),
      recentPayloads: new Map(),
    };
  }
  return g.__askShibiliRateState;
}

export function getEnvInt(val: string | undefined, fallback: number): number {
  if (!val) return fallback;
  const parsed = Number.parseInt(val, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getVisitorKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const realIp = request.headers.get('x-real-ip')?.trim();
  const ua = request.headers.get('user-agent')?.slice(0, 64) ?? 'unknown';
  const ip = forwarded || realIp || 'local-dev';
  // Lightweight non-reversible bucket identifier (never logs full raw UA/IP strings)
  let hash = 2166136261;
  const raw = `${ip}|${ua}`;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `v_${(hash >>> 0).toString(36)}`;
}

async function checkUpstashIncr(key: string, ttlSeconds: number, url: string, token: string): Promise<number | null> {
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', key],
        ['EXPIRE', key, ttlSeconds, 'NX'],
      ]),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ result?: number }>;
    return typeof data?.[0]?.result === 'number' ? data[0].result : null;
  } catch {
    return null;
  }
}

export async function acquireAiQuota(
  visitorKey: string,
  dedupeDigest: string,
  config: RateLimitConfig,
  redisEnv?: { url?: string; token?: string }
): Promise<{ decision: RateLimitDecision; release: () => void }> {
  const store = getStore();
  const now = Date.now();

  // Prune stale concurrent locks (> 35s)
  const lockAt = store.activeVisitors.get(visitorKey);
  if (lockAt && now - lockAt < 35_000) {
    return {
      decision: { allowed: false, reason: 'concurrent_request', retryAfterSec: 5 },
      release: () => {},
    };
  }

  // Prevent accidental double-tap duplicates within 2.5 seconds
  const prevDup = store.recentPayloads.get(`${visitorKey}:${dedupeDigest}`);
  if (prevDup && now - prevDup.at < 2500) {
    return {
      decision: { allowed: false, reason: 'concurrent_request', retryAfterSec: 3 },
      release: () => {},
    };
  }

  // Optional free-tier Upstash Redis distributed counters when user configures env vars
  if (redisEnv?.url && redisEnv?.token) {
    const dayKey = new Date(now).toISOString().slice(0, 10);
    const minSlot = Math.floor(now / 60_000);
    const [gCount, dCount, mCount] = await Promise.all([
      checkUpstashIncr(`ask:global:${dayKey}`, 90_000, redisEnv.url, redisEnv.token),
      checkUpstashIncr(`ask:day:${dayKey}:${visitorKey}`, 90_000, redisEnv.url, redisEnv.token),
      checkUpstashIncr(`ask:min:${minSlot}:${visitorKey}`, 90, redisEnv.url, redisEnv.token),
    ]);

    if (mCount !== null && mCount > config.visitorMinuteLimit) {
      return { decision: { allowed: false, reason: 'minute_limit', retryAfterSec: 45 }, release: () => {} };
    }
    if (dCount !== null && dCount > config.visitorDailyLimit) {
      return { decision: { allowed: false, reason: 'visitor_daily_limit', retryAfterSec: 3600 }, release: () => {} };
    }
    if (gCount !== null && gCount > config.dailyGlobalLimit) {
      return { decision: { allowed: false, reason: 'global_daily_limit', retryAfterSec: 3600 }, release: () => {} };
    }
  }

  // Best-effort in-memory quotas
  if (now > store.globalDaily.resetAt) {
    store.globalDaily = { count: 0, resetAt: now + 86_400_000 };
  }
  if (store.globalDaily.count >= config.dailyGlobalLimit) {
    return { decision: { allowed: false, reason: 'global_daily_limit', retryAfterSec: 3600 }, release: () => {} };
  }

  let vDay = store.visitorDaily.get(visitorKey);
  if (!vDay || now > vDay.resetAt) {
    vDay = { count: 0, resetAt: now + 86_400_000 };
    store.visitorDaily.set(visitorKey, vDay);
  }
  if (vDay.count >= config.visitorDailyLimit) {
    return { decision: { allowed: false, reason: 'visitor_daily_limit', retryAfterSec: 3600 }, release: () => {} };
  }

  let vMin = store.visitorMinute.get(visitorKey);
  if (!vMin || now > vMin.resetAt) {
    vMin = { count: 0, resetAt: now + 60_000 };
    store.visitorMinute.set(visitorKey, vMin);
  }
  if (vMin.count >= config.visitorMinuteLimit) {
    return {
      decision: {
        allowed: false,
        reason: 'minute_limit',
        retryAfterSec: Math.max(5, Math.ceil((vMin.resetAt - now) / 1000)),
      },
      release: () => {},
    };
  }

  store.globalDaily.count += 1;
  vDay.count += 1;
  vMin.count += 1;
  store.activeVisitors.set(visitorKey, now);
  store.recentPayloads.set(`${visitorKey}:${dedupeDigest}`, { at: now });

  // Keep map memory bounded
  if (store.recentPayloads.size > 200) {
    for (const [k, v] of store.recentPayloads.entries()) {
      if (now - v.at > 15_000) store.recentPayloads.delete(k);
    }
  }

  return {
    decision: { allowed: true },
    release: () => {
      store.activeVisitors.delete(visitorKey);
    },
  };
}
