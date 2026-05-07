import { NextResponse } from "next/server";
import { getEnv } from "@/src/lib/config";
import { signSessionToken, SESSION_COOKIE_NAME } from "@/src/lib/auth";
import type { LoginRequest, LoginResponse } from "@/src/types";

export async function POST(request: Request) {
  try {
    const body: LoginRequest = await request.json();
    const env = getEnv();

    if (body.pin !== env.DASHBOARD_PIN) {
      return NextResponse.json(
        { error: "Invalid PIN" },
        { status: 401 }
      );
    }

    const token = await signSessionToken();

    const response = NextResponse.json<LoginResponse>({ success: true });
    
    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30, // 30 days
    });

    return response;
  } catch (error) {
    return NextResponse.json(
      { error: "Bad Request" },
      { status: 400 }
    );
  }
}
