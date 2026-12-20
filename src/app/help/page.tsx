"use client";

import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { BottomNav } from "@/components/BottomNav";
import { HelpChat } from "@/components/HelpChat";
import { ChevronLeftIcon } from "@/components/Icons";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useT } from "@/hooks/useLanguage";
import { iconButton } from "@/lib/ui";

export default function HelpPage() {
  const t = useT();
  return (
    <AppShell>
      <div className="flex h-dvh flex-col">
        <header className="flex items-center gap-3 px-6 pt-safe pb-4">
          <Link href="/home" className={iconButton} aria-label={t("common.backHome")}>
            <ChevronLeftIcon />
          </Link>
          <div>
            <h1 className="text-lg font-extrabold">{t("help.title")}</h1>
            <p className="text-[13px] text-muted">{t("help.subtitle")}</p>
          </div>
          <ThemeToggle variant="plain" className="ml-auto" />
        </header>
        <Link
          href="/suggest"
          className="mx-6 mb-3 flex min-h-11 items-center rounded-card border border-line-mid px-4 text-sm font-semibold text-accent"
        >
          {t("suggest.link")} →
        </Link>
        <HelpChat />
        <BottomNav />
      </div>
    </AppShell>
  );
}
