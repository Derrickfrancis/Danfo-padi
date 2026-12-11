"use client";

import { useEffect, useState } from "react";
import {
  cleanAddressQuery,
  type AddressSuggestion,
} from "@/lib/address-search";
import type { AddressSearchApi } from "./useAddressSearch";

// How long to wait after the last key press before searching, so a fast typist makes one search, not many.
export const ADDRESS_DELAY_MS = 400;

type Answer = {
  query: string;
  suggestions: AddressSuggestion[];
  failed: boolean;
};

export type AddressSuggestions = {
  suggestions: AddressSuggestion[];
  loading: boolean;
  failed: boolean;
};

// Suggestions for what has been typed, from the address search, or nothing at all when it is switched off.
// A search is only made after a pause, for a long enough piece of text, and an old answer is never shown for new text.
export function useAddressSuggestions(
  text: string,
  api: AddressSearchApi | null,
): AddressSuggestions {
  const query = cleanAddressQuery(text);
  const [answer, setAnswer] = useState<Answer | null>(null);

  useEffect(() => {
    if (!api || query === null) return undefined;

    let cancelled = false;
    const timer = setTimeout(() => {
      api
        .suggest(query)
        .then((suggestions) => {
          if (!cancelled) setAnswer({ query, suggestions, failed: false });
        })
        .catch(() => {
          if (!cancelled) setAnswer({ query, suggestions: [], failed: true });
        });
    }, ADDRESS_DELAY_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [api, query]);

  const current =
    api && query !== null && answer !== null && answer.query === query
      ? answer
      : null;
  return {
    suggestions: current?.suggestions ?? [],
    failed: current?.failed ?? false,
    loading: api !== null && query !== null && current === null,
  };
}
