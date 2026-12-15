import { NextResponse, type NextRequest } from "next/server";

// Unique visitor counter. Only one number is stored: the total.
// Each browser gets an anonymous random ID (a cookie here, plus one in its local
// storage) so return visits are not counted again. Nothing about the visitor is saved.
//
// Storage: Upstash Redis from the Vercel Marketplace (free plan). Connecting it to
// the Vercel project adds KV_REST_API_URL and KV_REST_API_TOKEN automatically.

export const dynamic = "force-dynamic";

const KEY = "portfolio:unique-visitors";
const COOKIE = "sj_explorer";
const BOTS = /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|lighthouse|pagespeed|vercel-screenshot/i;

const REDIS_URL = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;

async function redis(command: string[]): Promise<unknown> {
  const res = await fetch(REDIS_URL!, {
    method: "POST",
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Redis responded ${res.status}`);
  return ((await res.json()) as { result: unknown }).result;
}

export async function POST(req: NextRequest) {
  if (!REDIS_URL || !REDIS_TOKEN) return NextResponse.json({ count: null });

  const known = !!req.cookies.get(COOKIE) || req.headers.get("x-explorer") === "returning";
  const bot = BOTS.test(req.headers.get("user-agent") ?? "");
  const isNew = !known && !bot;

  try {
    const count = Number(await redis(isNew ? ["INCR", KEY] : ["GET", KEY])) || 0;
    const res = NextResponse.json({ count }, { headers: { "Cache-Control": "no-store" } });
    if (!req.cookies.get(COOKIE) && !bot) {
      res.cookies.set(COOKIE, crypto.randomUUID(), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 60 * 60 * 24 * 400,
        path: "/",
      });
    }
    return res;
  } catch (err) {
    console.error("visitor counter:", err);
    return NextResponse.json({ count: null });
  }
}
