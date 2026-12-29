import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export interface Session {
  uid: number;
  org: number;
  role: "super" | "owner" | "manager" | "agent";
  branch: number | null;
  name: string;
}
const COOKIE = "loan_session";
const key = () => new TextEncoder().encode(process.env.AUTH_SECRET || "dev-secret-change-me-dev-secret-change-me");

export async function signSession(s: Session) {
  return new SignJWT({ ...s }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("30d").sign(key());
}
export async function setSessionCookie(s: Session) {
  const token = await signSession(s);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: 60 * 60 * 24 * 30,
  });
}
export async function clearSession() {
  (await cookies()).delete(COOKIE);
}
export async function getSession(): Promise<Session | null> {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  try {
    const { payload } = await jwtVerify(t, key());
    return payload as unknown as Session;
  } catch {
    return null;
  }
}
