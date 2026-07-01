import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isAllowedEmail } from "@/lib/auth";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  function buildRedirect(path: string) {
    if (siteUrl) return NextResponse.redirect(`${siteUrl}${path}`);
    const forwardedHost = request.headers.get("x-forwarded-host");
    if (forwardedHost) return NextResponse.redirect(`https://${forwardedHost}${path}`);
    const { origin } = new URL(request.url);
    return NextResponse.redirect(`${origin}${path}`);
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const email = user.email ?? "";
        if (!isAllowedEmail(email)) {
          await supabase.auth.signOut();
          return buildRedirect("/login?error=not_allowed");
        }

        const { error: profileError } = await supabase.from("profiles").upsert({
          id: user.id,
          email,
          full_name: user.user_metadata?.full_name ?? null,
          avatar_url: user.user_metadata?.avatar_url ?? null,
        });
        if (profileError) {
          console.error("Failed to sync profile on auth callback", profileError);
          return buildRedirect("/login?error=profile_sync_failed");
        }
      }

      return buildRedirect(next);
    }
  }

  return buildRedirect("/login?error=auth_failed");
}
