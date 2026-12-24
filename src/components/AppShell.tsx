import type { ReactNode } from "react";

// The phone-width frame every screen sits in. On a phone it fills the screen.
// On a larger screen it stays 430px wide and centred, with a soft edge.
// `fitScreen` makes it exactly the screen's height, so the bottom bar is always in view and only the
// part of the screen marked to scroll does. On a very short screen it scrolls as a whole instead.
export function AppShell({
  children,
  fitScreen = false,
}: {
  children: ReactNode;
  fitScreen?: boolean;
}) {
  const height = fitScreen
    ? "h-dvh [@media(max-height:520px)]:h-auto [@media(max-height:520px)]:min-h-dvh"
    : "min-h-dvh";
  return (
    <main className={`relative mx-auto flex ${height} w-full max-w-[430px] flex-col overflow-hidden bg-surface min-[431px]:shadow-2xl min-[431px]:ring-1 min-[431px]:ring-line-mid`}>
      {children}
    </main>
  );
}
