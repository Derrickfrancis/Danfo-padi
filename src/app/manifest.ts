import type { MetadataRoute } from "next";

// Lets a phone offer "Add to Home screen" with our icon and colours.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Danfo Padi",
    short_name: "Danfo Padi",
    description:
      "Know which bus or keke to take, how much to pay, and how to get there.",
    start_url: "/home",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#5B2BD6",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
