"use client";

import { useState } from "react";
import { useT } from "@/hooks/useLanguage";
import { useSavedTrips } from "@/hooks/useSavedTrips";
import type { LangCode } from "@/lib/i18n";
import { isSaved, type SavedTripInput } from "@/lib/saved-trips";
import { saveTrip, unsaveTrip } from "@/lib/saved-trips-store";

// Keeps a trip on this phone, or takes it off again.
export function SaveTripButton({
  trip,
  lang,
}: {
  trip: SavedTripInput;
  lang?: LangCode; // the language the server built the screen in
}) {
  const t = useT(lang);
  const savedTrips = useSavedTrips();
  const saved = isSaved(savedTrips, trip.href);
  const [failed, setFailed] = useState(false);

  function toggle() {
    const worked = saved
      ? unsaveTrip(trip.href)
      : saveTrip({ ...trip, savedAt: Date.now() });
    setFailed(!worked);
  }

  return (
    <div>
      <button
        type="button"
        onClick={toggle}
        className={`flex min-h-11 w-full items-center justify-center rounded-field border border-line-mid text-sm font-bold text-accent ${
          saved ? "bg-primary-light" : "bg-surface"
        }`}
      >
        {saved ? t("save.saved") : t("save.save")}
      </button>
      {failed && (
        <p role="alert" className="mt-2 text-[13px] text-muted">
          {t("save.failed")}
        </p>
      )}
    </div>
  );
}
