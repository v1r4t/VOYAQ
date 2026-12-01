"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/utils/cn";
import { dashboardNavItems } from "../constants/nav-config";
import { isNavActive, MobileTabBar } from "./MobileTabBar";

export function DashboardNav() {
  const pathname = usePathname();

  return (
    <>
      <nav aria-label="Primary" className="hidden md:block border-b-2 border-ink bg-surface-card">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-2 overflow-x-auto">
          {dashboardNavItems.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-bruted border-2 font-heading text-sm font-semibold transition-all whitespace-nowrap",
                  active
                    ? "bg-accent text-surface border-ink shadow-bruted-sm"
                    : "bg-surface-card text-ink-muted border-ink/15 hover:text-ink hover:border-ink/40 hover:bg-surface-alt",
                )}
                aria-current={active ? "page" : undefined}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <MobileTabBar />
    </>
  );
}
