"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AppShell } from "@/components/AppShell";
import { primaryButton } from "@/lib/ui";

// Shown when something unexpected breaks while a screen is being drawn.
// Nothing from the error itself is put on the screen, because it could reveal how the app
// works inside. The short reference lets us find the full details in the server's log.
export default function ErrorPage({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error("Screen error. Reference:", error.digest ?? "none");
  }, [error]);

  return (
    <AppShell>
      <div className="flex flex-1 flex-col justify-center gap-4 px-6">
        <h1 className="text-[26px] leading-tight font-extrabold">
          Something went wrong
        </h1>
        <p className="text-[15px] leading-normal text-muted">
          We could not show this screen. Please try again. If it keeps
          happening, the problem is on our side, not yours.
        </p>
        <button
          type="button"
          onClick={() => unstable_retry()}
          className={primaryButton}
        >
          Try again
        </button>
        <Link
          href="/home"
          className="flex min-h-11 items-center justify-center text-sm font-bold text-primary"
        >
          Back to home
        </Link>
        {error.digest && (
          <p className="text-center text-xs text-muted">
            Reference: {error.digest}
          </p>
        )}
      </div>
    </AppShell>
  );
}
