import { Ratelimit } from "@upstash/ratelimit";
import redis from "@/database/redis/redis";

const ratelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.fixedWindow(5, "1m"),
  analytics: true,
  prefix: "@upstash/ratelimit",
});

export type RateLimitResult = "ok" | "limited" | "error";

// Returns "error" when the rate-limit service cannot be reached, so callers
// can return a normal error reply instead of throwing.
export const checkRateLimit = async (ip: string): Promise<RateLimitResult> => {
  try {
    const { success } = await ratelimit.limit(ip);
    return success ? "ok" : "limited";
  } catch (err) {
    console.error("Rate limit check failed", err);
    return "error";
  }
};
