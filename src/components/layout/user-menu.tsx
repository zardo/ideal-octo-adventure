"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function UserMenu({ email, name }: { email: string; name: string | null }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const initials = (name ?? email).slice(0, 2).toUpperCase();

  async function signOut() {
    setPending(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2 border-t border-line px-1 pt-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent-ink">
        {initials}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium text-ink">{name ?? "Conta"}</p>
        <p className="truncate text-[0.7rem] text-ink-faint">{email}</p>
      </div>
      <button
        onClick={signOut}
        disabled={pending}
        title="Sair"
        className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-faint transition-colors hover:bg-surface-muted hover:text-ink disabled:opacity-50"
      >
        <LogOut className="size-4" />
      </button>
    </div>
  );
}
