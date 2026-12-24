"use client";

import { useT } from "@/hooks/useLanguage";
import { useTripSharing } from "@/hooks/useTripSharing";
import type { LangCode } from "@/lib/i18n";
import { setTripSharing } from "@/lib/trip-sharing-store";

// "Trip sharing is on. Turn off": lets a rider change their answer at any time.
export function TripSharingToggle({ lang, className = "" }: { lang?: LangCode; className?: string }) {
  const t = useT(lang);
  const on = useTripSharing() === "yes";
  return (
    <p className={`flex flex-wrap items-center gap-x-2 text-[13px] text-muted ${className}`}>
      <span role="status">{on ? t("trip.on") : t("trip.off")}</span>
      <button
        type="button"
        onClick={() => setTripSharing(on ? "no" : "yes")}
        className="min-h-11 font-bold text-accent underline"
      >
        {on ? t("trip.turnOff") : t("trip.turnOn")}
      </button>
    </p>
  );
}
