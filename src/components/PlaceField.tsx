"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { useAddressSearch } from "@/hooks/useAddressSearch";
import { useAddressSuggestions } from "@/hooks/useAddressSuggestions";
import { useT } from "@/hooks/useLanguage";
import {
  MIN_QUERY_CHARS,
  usePlaceSuggestions,
} from "@/hooks/usePlaceSuggestions";
import type { AddressSuggestion, ResolvedAddress } from "@/lib/address-search";
import type { MessageKey } from "@/lib/messages";
import type { PlaceMatch } from "@/lib/places";
import type { FetchPlacesFailure } from "@/lib/places-client";
import {
  buildOptions,
  stepActive,
  type SuggestionOption,
} from "@/lib/suggestion-options";

// What to say when our stop lookup fails. "aborted" means a newer search replaced it: say nothing.
const FAILURE_MESSAGES: Record<FetchPlacesFailure, MessageKey | null> = {
  aborted: null,
  network: "place.network",
  rate_limited: "place.rateLimited",
  bad_request: "place.badRequest",
  server_error: "place.unavailable",
  bad_response: "place.unavailable",
};

type PlaceFieldProps = {
  label: string; // for example "Where you Dey"
  placeholder: string;
  icon: ReactNode;
  text: string;
  isChosen: boolean; // true once a place has been picked, so we stop suggesting
  onTextChange: (text: string) => void;
  onPick: (place: PlaceMatch) => void; // a stop from our own list
  onPickAddress: (address: ResolvedAddress) => void; // an address, with its exact spot
  trailing?: ReactNode; // for example the buttons at the end of the row
};

const rowClass =
  "flex items-center gap-3 rounded-chip text-accent focus-within:outline-3 focus-within:-outline-offset-2 focus-within:outline-glow";
const inputClass =
  "h-12 w-full min-w-0 flex-1 border-0 bg-transparent text-[15px] font-semibold text-ink outline-none placeholder:font-semibold placeholder:text-muted";

// A text box that suggests places as you type: our own stops first, then, when address search is
// switched on, real addresses and landmarks. It follows the standard "combobox" pattern, so a
// keyboard and a screen reader work with it.
export function PlaceField({
  label,
  placeholder,
  icon,
  text,
  isChosen,
  onTextChange,
  onPick,
  onPickAddress,
  trailing,
}: PlaceFieldProps) {
  const listId = useId();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [resolving, setResolving] = useState(false);
  const [addressProblem, setAddressProblem] = useState(false);

  const addressApi = useAddressSearch();
  const { places, loading, failure } = usePlaceSuggestions(
    isChosen ? "" : text,
  );
  // Addresses are only searched for while the list is open, so nothing is sent while the box is idle.
  const addresses = useAddressSuggestions(
    open && !isChosen ? text : "",
    addressApi,
  );

  const wanted = !isChosen && text.trim().length >= MIN_QUERY_CHARS;
  const showList = open && wanted;
  const options = buildOptions(places, addresses.suggestions);
  // Keep the highlighted line valid even if the list got shorter since the last key press.
  const activeIndex = active >= 0 && active < options.length ? active : -1;

  function close() {
    setOpen(false);
    setActive(-1);
  }

  async function pickAddress(suggestion: AddressSuggestion) {
    if (!addressApi) return;
    close();
    setResolving(true);
    setAddressProblem(false);
    try {
      const resolved = await addressApi.resolve(suggestion.id);
      if (resolved) onPickAddress(resolved);
      else setAddressProblem(true);
    } catch {
      setAddressProblem(true);
    } finally {
      setResolving(false);
    }
  }

  function choose(option: SuggestionOption) {
    if (option.kind === "stop") {
      onPick(option.place);
      close();
    } else {
      void pickAddress(option.suggestion);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (e.key === "ArrowDown" && wanted && !open) {
      setOpen(true);
      return;
    }
    if (!showList || options.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive(stepActive(activeIndex, options.length, "down"));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive(stepActive(activeIndex, options.length, "up"));
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      choose(options[activeIndex]);
    }
  }

  // What to say when there is nothing to list.
  const searching = loading || addresses.loading;
  const failureKey = failure ? FAILURE_MESSAGES[failure] : null;
  const emptyMessage = failure
    ? failureKey
      ? t(failureKey)
      : ""
    : searching
      ? t("place.looking")
      : addressApi
        ? t("place.noMatchAddress")
        : t("place.noMatchStops");

  return (
    <div className="relative">
      <div className={rowClass}>
        {icon}
        <input
          className={inputClass}
          role="combobox"
          aria-label={label}
          aria-expanded={showList}
          aria-controls={showList ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={
            activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined
          }
          placeholder={placeholder}
          value={text}
          autoComplete="off"
          onChange={(e) => {
            onTextChange(e.target.value);
            setAddressProblem(false);
            setOpen(true);
            setActive(-1);
          }}
          onKeyDown={handleKeyDown}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
        />
        {trailing}
      </div>

      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label={t("place.suggestions", { label })}
          className="absolute top-full right-0 left-0 z-20 mt-1 max-h-64 overflow-auto rounded-card border border-line-mid bg-surface py-1 text-ink shadow-xl"
        >
          {options.map((option, index) => (
            <li
              key={option.key}
              id={`${listId}-option-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              className={`flex min-h-11 cursor-pointer flex-col justify-center px-4 py-1.5 ${index === activeIndex ? "bg-primary-light" : ""}`}
              // Keeps the box focused, so a tap picks the line instead of first closing the list.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(option)}
            >
              {option.kind === "stop" ? (
                <>
                  <span className="text-[15px] font-semibold">
                    {option.place.name}
                  </span>
                  <span className="text-xs text-muted">
                    {t("place.stop", { area: option.place.area })}
                  </span>
                </>
              ) : (
                <>
                  <span className="text-[15px] font-semibold">
                    {option.suggestion.main}
                  </span>
                  <span className="text-xs text-muted">
                    {option.suggestion.secondary
                      ? t("place.addressAt", {
                          where: option.suggestion.secondary,
                        })
                      : t("place.address")}
                  </span>
                </>
              )}
            </li>
          ))}
          {options.length === 0 && (
            <li role="presentation" className="px-4 py-3 text-sm text-muted">
              {emptyMessage}
            </li>
          )}
          {options.length > 0 && addresses.failed && (
            <li role="presentation" className="px-4 py-2 text-xs text-muted">
              {t("place.addressOff")}
            </li>
          )}
        </ul>
      )}

      {resolving && (
        <p role="status" className="px-1 pb-1 text-xs text-muted">
          {t("place.finding")}
        </p>
      )}
      {addressProblem && (
        <p role="alert" className="px-1 pb-1 text-xs text-muted">
          {t("place.addressProblem")}
        </p>
      )}

      {/* Tells a screen reader how many lines are available, once we know. */}
      <span role="status" className="sr-only">
        {showList && !searching && !failure
          ? t("place.count", { n: options.length })
          : ""}
      </span>
    </div>
  );
}
