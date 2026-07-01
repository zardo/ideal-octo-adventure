"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { LoaderCircle } from "lucide-react";

function LoginInner() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const errorParam = searchParams.get("error");

  const errorMessage =
    error ??
    (errorParam === "not_allowed"
      ? "Esta conta não tem acesso ao Adventures."
      : errorParam === "auth_failed"
        ? "Falha na autenticação. Tente novamente."
        : errorParam === "profile_sync_failed"
          ? "Não foi possível sincronizar o perfil. Tente novamente."
          : null);

  async function handleLogin() {
    setPending(true);
    setError(null);
    const supabase = createClient();
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          // `||` (not `??`) so an empty NEXT_PUBLIC_SITE_URL in dev falls back to
          // the live origin — each Conductor workspace runs on its own port.
          redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || window.location.origin}/auth/callback`,
        },
      });
      if (oauthError) throw oauthError;
    } catch (err) {
      setPending(false);
      setError(err instanceof Error ? err.message : "Falha no login");
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-6">
      <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-8">
        <div className="text-center">
          <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-white shadow-sm">
            <svg width="26" height="26" viewBox="0 0 32 32" fill="none">
              <path d="M16 6L25 25H7L16 6Z" fill="#5eead4" />
              <path d="M16 14L20.5 25H11.5L16 14Z" fill="#ffffff" />
            </svg>
          </div>
          <p className="mb-2 font-mono text-[0.65rem] uppercase tracking-[0.3em] text-accent-ink">
            Finanças · Lucas & Adri
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">Adventures</h1>
          <p className="mt-2 text-sm text-ink-faint">
            Entre com a sua conta Google autorizada
          </p>
        </div>

        <Button onClick={handleLogin} className="w-full" size="lg" variant="secondary" disabled={pending}>
          {pending ? (
            <LoaderCircle className="animate-spin" />
          ) : (
            <svg className="h-5 w-5" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
          )}
          {pending ? "Redirecionando..." : "Entrar com o Google"}
        </Button>

        {errorMessage && <p className="text-center text-xs text-[color:var(--color-negative)]">{errorMessage}</p>}
        <p className="text-center text-[0.7rem] text-ink-faint">
          Acesso exclusivo para contas previamente autorizadas.
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
