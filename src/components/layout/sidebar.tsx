import { LayoutDashboard, Wallet, Target, LineChart, ArrowDownToLine, Coins } from "lucide-react";
import { SidebarLink } from "./sidebar-link";
import { UserMenu } from "./user-menu";

const NAV = [
  { href: "/", label: "Visão Geral", icon: <LayoutDashboard />, exact: true },
  { href: "/aplicacoes", label: "Aplicações", icon: <Wallet /> },
  { href: "/capital", label: "Capital", icon: <Coins /> },
  { href: "/planning", label: "Planejamento", icon: <Target /> },
  { href: "/tracking", label: "Acompanhamento", icon: <LineChart /> },
  { href: "/strategy", label: "Retiradas", icon: <ArrowDownToLine /> },
];

export function Sidebar({ email, name }: { email: string; name: string | null }) {
  return (
    <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col gap-6 border-r border-line bg-surface px-3 py-5">
      <div className="flex items-center gap-2.5 px-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-white">
          <svg width="18" height="18" viewBox="0 0 32 32" fill="none">
            <path d="M16 6L25 25H7L16 6Z" fill="#5eead4" />
            <path d="M16 14L20.5 25H11.5L16 14Z" fill="#ffffff" />
          </svg>
        </div>
        <div className="leading-tight">
          <p className="text-sm font-semibold tracking-tight text-ink">Adventures</p>
          <p className="text-[0.65rem] text-ink-faint">Lucas &amp; Adri</p>
        </div>
      </div>

      <nav className="flex flex-1 flex-col gap-0.5">
        {NAV.map((item) => (
          <SidebarLink key={item.href} {...item} />
        ))}
      </nav>

      <UserMenu email={email} name={name} />
    </aside>
  );
}
