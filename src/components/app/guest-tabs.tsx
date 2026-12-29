"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LINKS } from "./app-sidebar";

/*
  The sections along the bottom of a phone, for visitors with no account
  (founder 2026-12-29). From lg up the sidebar is pinned instead. Profile is
  left out: signed out it has nothing to show.
*/
const TABS = LINKS.filter((l) => l.href !== "/profile");

export function GuestTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Sections" className="shrink-0 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid max-w-[560px] grid-cols-5">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] transition-colors duration-200 ease-out",
                  active ? "font-medium text-foreground" : "text-muted hover:text-foreground",
                )}
              >
                <Icon className="size-[18px]" />
                {href === "/ask" ? "Ask" : label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
