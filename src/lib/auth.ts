import { SignJWT, jwtVerify } from "jose";
import { getEnv } from "./config";

// We encode the DASHBOARD_PIN into a Uint8Array for jose
const getSecret = () => new TextEncoder().encode(getEnv().DASHBOARD_PIN);

export const SESSION_COOKIE_NAME = "intouch_session";

export async function signSessionToken(): Promise<string> {
  const secret = getSecret();
  return new SignJWT({ authenticated: true })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d") // 30 days session
    .sign(secret);
}

export async function verifySessionToken(token: string): Promise<boolean> {
  try {
    const secret = getSecret();
    const { payload } = await jwtVerify(token, secret);
    return payload.authenticated === true;
  } catch (err) {
    return false;
  }
}
