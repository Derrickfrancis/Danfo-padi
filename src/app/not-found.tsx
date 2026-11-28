import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { primaryButton } from "@/lib/ui";

// Shown for any address that does not exist.
export default function NotFound() {
  return (
    <AppShell>
      <div className="flex flex-1 flex-col justify-center gap-4 px-6">
        <p className="text-sm font-bold text-primary">404</p>
        <h1 className="text-[26px] leading-tight font-extrabold">
          We could not find that page
        </h1>
        <p className="text-[15px] leading-normal text-muted">
          The link may be old or mistyped.
        </p>
        <Link href="/home" className={primaryButton}>
          Back to home
        </Link>
      </div>
    </AppShell>
  );
}
