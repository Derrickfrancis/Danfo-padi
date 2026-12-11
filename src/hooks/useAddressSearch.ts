"use client";

import { useMemo, useRef } from "react";
import {
  createAddressSearch,
  type AddressSuggestion,
  type ResolvedAddress,
} from "@/lib/address-search";
import { publicEnv } from "@/lib/env";
import { loadPlacesApi } from "@/lib/google-places";

export type AddressSearchApi = {
  suggest: (input: string) => Promise<AddressSuggestion[]>;
  resolve: (id: string) => Promise<ResolvedAddress | null>;
};

// Address search is only switched on when the app uses Google and has a usable key. Otherwise this
// gives back nothing, and the boxes suggest only our own stops. Google's code is fetched on first use.
export function useAddressSearch(): AddressSearchApi | null {
  const { mapProvider, googleMapsApiKey } = publicEnv;
  const search = useRef<Promise<ReturnType<typeof createAddressSearch>> | null>(
    null,
  );

  return useMemo(() => {
    if (mapProvider !== "google" || googleMapsApiKey === null) return null;
    const key = googleMapsApiKey;

    const ready = () => {
      if (!search.current) {
        search.current = loadPlacesApi(key)
          .then(createAddressSearch)
          .catch((error: unknown) => {
            search.current = null; // so a later try can start again
            throw error;
          });
      }
      return search.current;
    };

    return {
      suggest: async (input: string) => (await ready()).suggest(input),
      resolve: async (id: string) => (await ready()).resolve(id),
    };
  }, [mapProvider, googleMapsApiKey]);
}
