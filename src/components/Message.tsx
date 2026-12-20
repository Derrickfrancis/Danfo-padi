import Link from "next/link";
import type { ReactNode } from "react";
import type { LangCode } from "@/lib/i18n";
import { translator } from "@/lib/messages";
import { iconButton, primaryButton } from "@/lib/ui";
import { AppShell } from "./AppShell";
import { ThemeToggle } from "./ThemeToggle";
import { ChevronLeftIcon } from "./Icons";

type MessageProps = {
  title: string;
  text: ReactNode;
  href?: string; // where the back arrow and the button go
  actionLabel?: string;
  lang?: LangCode; // the language this visitor chose, for the fixed words on the screen
  secondary?: { href: string; label: string }; // a second, quieter link under the button
};

// A simple screen for when there is nothing to show: a bad link, too many tries, no routes.
export function Message({
  title,
  text,
  href = "/home",
  actionLabel,
  lang = "en",
  secondary,
}: MessageProps) {
  const t = translator(lang);
  return (
    <AppShell>
      <header className="flex items-center gap-3 px-6 pt-safe pb-4">
        <Link href={href} className={iconButton} aria-label={t("common.goBack")}>
          <ChevronLeftIcon />
        </Link>
        <h1 className="text-lg font-extrabold">{title}</h1>
        <ThemeToggle variant="plain" className="ml-auto" lang={lang} />
      </header>
      <div className="flex flex-col gap-4 px-6">
        <p className="text-[15px] leading-normal text-muted">{text}</p>
        <Link href={href} className={primaryButton}>
          {actionLabel ?? t("common.searchAgain")}
        </Link>
        {secondary && (
          <Link
            href={secondary.href}
            className="flex min-h-11 items-center justify-center text-sm font-semibold text-accent underline"
          >
            {secondary.label}
          </Link>
        )}
      </div>
    </AppShell>
  );
}
