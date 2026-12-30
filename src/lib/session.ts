import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import Redis from "ioredis";

const cookieName = "retrieval_session";
const lifetime = 8 * 60 * 60;
let client: Redis | undefined;

function redis() {
  if (!process.env.REDIS_URL) throw new Error("Missing REDIS_URL");
  return client ??= new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 1 });
}

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

function sessionKey(token: string) {
  return "retrieval:session:" + digest(token).toString("hex");
}

export function setupIssue() {
  if (!process.env.APP_USERNAME) return "Set APP_USERNAME in .env and restart the app.";
  if ((process.env.APP_PASSWORD?.length ?? 0) < 12) {
    return "Set APP_PASSWORD to at least 12 characters in .env and restart the app.";
  }
  if (!process.env.REDIS_URL) return "Set REDIS_URL in .env and restart the app.";
  return null;
}

function account() {
  return digest(JSON.stringify([process.env.APP_USERNAME, process.env.APP_PASSWORD])).toString("hex");
}

export async function signedIn() {
  const token = (await cookies()).get(cookieName)?.value;
  return !!token && !setupIssue() && await redis().get(sessionKey(token)) === account();
}

export async function authorize() {
  if (!await signedIn()) {
    return Response.json({ error: "Please sign in again." }, { status: 401 });
  }
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) await redis().del(sessionKey(token));
  jar.delete(cookieName);
}

export async function signIn(username: string, password: string, secure: boolean) {
  if (setupIssue()) return "setup";
  const attempts = "retrieval:login:" + Math.floor(Date.now() / 60000);
  const count = await redis().incr(attempts);
  if (count === 1) await redis().expire(attempts, 120);
  if (count > 20) return "limited";
  if (!timingSafeEqual(digest(JSON.stringify([username, password])), Buffer.from(account(), "hex"))) {
    return "invalid";
  }
  await redis().del(attempts);
  await signOut();
  const token = randomBytes(32).toString("hex");
  await redis().set(sessionKey(token), account(), "EX", lifetime);
  (await cookies()).set(cookieName, token, {
    httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: lifetime,
  });
}
