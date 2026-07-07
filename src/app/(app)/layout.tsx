import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isAllowedEmail } from "@/lib/auth";
import { Sidebar } from "@/components/layout/sidebar";
import { ProgressProvider } from "@/components/ui/progress-bar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAllowedEmail(user.email)) {
    redirect("/login");
  }

  const name =
    (user.user_metadata?.full_name as string | undefined) ?? user.email ?? null;

  return (
    <ProgressProvider>
      <div className="flex min-h-screen bg-canvas">
        <Sidebar email={user.email ?? ""} name={name} />
        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-6xl px-6 py-8 lg:px-10">{children}</div>
        </main>
      </div>
    </ProgressProvider>
  );
}
