import { NextResponse, type NextRequest } from "next/server";
import {
  FORGOT_PASSWORD_PATH,
  NEW_PASSWORD_PATH,
  safeRedirectPath,
  SIGN_IN_PATH,
} from "@/lib/auth/routes";
import { sessionUserFromAuthUser } from "@/server/auth/session";
import { createSupabaseServerClient } from "@/server/auth/supabase";
import { upsertUser } from "@/server/services/users";

/**
 * Where links in auth emails lead: exchanges the one-time code for a session,
 * then continues into the app, or to choosing a new password.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeRedirectPath(searchParams.get("next"));

  if (code) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user?.email) {
      await upsertUser(sessionUserFromAuthUser(data.user));
      return NextResponse.redirect(new URL(next, request.url));
    }
  }

  const failure =
    next === NEW_PASSWORD_PATH
      ? new URL(`${FORGOT_PASSWORD_PATH}?error=link`, request.url)
      : new URL(`${SIGN_IN_PATH}?error=confirmation`, request.url);
  return NextResponse.redirect(failure);
}
