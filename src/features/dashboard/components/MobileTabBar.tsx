"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/utils/cn";
import { dashboardNavItems } from "../constants/nav-config";

export function isNavActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") {
    return (
      pathname === "/dashboard" ||
      pathname.startsWith("/workspace") ||
      pathname.startsWith("/trip")
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function MobileTabBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobile primary"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t-2 border-ink bg-surface-card/95 backdrop-blur-sm"
    >
      <div className="grid grid-cols-3 gap-1 px-2 py-2 pb-[calc(env(safe-area-inset-bottom,0px)+0.5rem)]">
        {dashboardNavItems.map((item) => {
          const Icon = item.icon;
          const active = isNavActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-[12px] border-2 px-1 py-2 font-mono text-[10px] uppercase tracking-wider transition-all",
                active
                  ? "bg-accent text-surface border-ink"
                  : "bg-surface-card text-ink-muted border-transparent hover:text-ink hover:border-ink/20",
              )}
              aria-current={active ? "page" : undefined}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
