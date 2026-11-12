import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const COOKIE = "nl_forms_admin";
const SESSION_HOURS = 8;

export function json(
  data: unknown,
  status = 200,
  headers: Record<string, string> = {},
) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
      ...headers,
    },
  });
}

export function clientIp(request: Request) {
  return (
    request.headers.get("x-real-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local"
  );
}

/** Bloqueia POSTs vindos de outros sites (proteção extra contra CSRF). */
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

const secret = () => process.env.FORMS_SESSION_SECRET || "";
export const authConfigured = () =>
  Boolean(process.env.FORMS_ADMIN_PASSWORD) && secret().length >= 32;

const digest = (value: string) => createHash("sha256").update(value).digest();
export function passwordMatches(candidate: string) {
  const expected = process.env.FORMS_ADMIN_PASSWORD || "";
  if (!expected) return false;
  return timingSafeEqual(digest(candidate), digest(expected));
}

const sign = (payload: string) =>
  createHmac("sha256", secret()).update(payload).digest("base64url");

export function createSessionCookie(request: Request) {
  const exp = Date.now() + SESSION_HOURS * 3600 * 1000;
  const payload = Buffer.from(JSON.stringify({ exp })).toString("base64url");
  const value = `${payload}.${sign(payload)}`;
  return cookieHeader(request, value, SESSION_HOURS * 3600);
}
export const clearSessionCookie = (request: Request) =>
  cookieHeader(request, "", 0);

function cookieHeader(request: Request, value: string, maxAge: number) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=${value}; Path=/api/forms; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

export function isAuthenticated(request: Request) {
  if (!authConfigured()) return false;
  const cookie = request.headers.get("cookie") || "";
  const value = cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);
  if (!value) return false;
  const [payload, signature] = value.split(".");
  if (!payload || !signature) return false;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given))
    return false;
  try {
    const { exp } = JSON.parse(
      Buffer.from(payload, "base64url").toString(),
    ) as { exp: number };
    return typeof exp === "number" && exp > Date.now();
  } catch {
    return false;
  }
}
