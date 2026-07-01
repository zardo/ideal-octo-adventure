"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface SidebarLinkProps {
  href: string;
  label: string;
  icon: React.ReactNode;
  /** Match nested routes too (e.g. /planning/123). */
  exact?: boolean;
}

export function SidebarLink({ href, label, icon, exact }: SidebarLinkProps) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors [&_svg]:size-4 [&_svg]:shrink-0",
        active
          ? "bg-accent-soft text-accent-ink"
          : "text-ink-soft hover:bg-surface-muted hover:text-ink"
      )}
    >
      {icon}
      {label}
    </Link>
  );
}
