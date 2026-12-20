"use client";

import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { BottomNav } from "@/components/BottomNav";
import { ChevronLeftIcon } from "@/components/Icons";
import { SuggestForm } from "@/components/SuggestForm";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useT } from "@/hooks/useLanguage";
import { iconButton } from "@/lib/ui";

export default function SuggestPage() {
  const t = useT();
  return (
    <AppShell>
      <header className="flex items-center gap-3 px-6 pt-safe pb-4">
        <Link href="/help" className={iconButton} aria-label={t("help.open")}>
          <ChevronLeftIcon />
        </Link>
        <div>
          <h1 className="text-lg font-extrabold">{t("suggest.title")}</h1>
          <p className="text-[13px] text-muted">{t("suggest.subtitle")}</p>
        </div>
        <ThemeToggle variant="plain" className="ml-auto" />
      </header>
      <SuggestForm />
      <BottomNav />
    </AppShell>
  );
}
