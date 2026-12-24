"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/hooks/useLanguage";
import type { MessageKey } from "@/lib/messages";

const ITEMS: { href: string; label: MessageKey }[] = [
  { href: "/home", label: "nav.home" },
  { href: "/saved", label: "nav.saved" },
  { href: "/suggest", label: "nav.suggest" },
  { href: "/help", label: "nav.help" },
];

export function BottomNav() {
  const pathname = usePathname();
  const t = useT();
  return (
    <nav aria-label={t("nav.main")} className="mt-auto flex flex-none justify-between border-t border-line-soft px-6 pt-3 pb-safe">
      {ITEMS.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-11 items-center justify-center text-xs ${
              active ? "font-bold text-accent" : "font-semibold text-muted"
            }`}
          >
            {t(item.label)}
          </Link>
        );
      })}
    </nav>
  );
}
