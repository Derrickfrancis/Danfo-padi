import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { ALLOW_SEARCH_ENGINES, buildRobotsMeta } from "@/lib/site";
import { themeInitScript } from "@/lib/theme";

// The font file comes from our own project (installed as a package), so nothing is fetched
// from Google when the app builds or starts. It is one "variable" font, so a single file
// covers every weight from 200 to 800.
const jakarta = localFont({
  src: "../../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2",
  weight: "200 800",
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Danfo Padi",
  applicationName: "Danfo Padi",
  robots: buildRobotsMeta(ALLOW_SEARCH_ENGINES),
  description:
    "Know which bus or keke to take, how much to pay, and how to get there.",
  // The tile on a light tab strip, the white pin on a dark one, and the classic .ico for browsers
  // that ignore the others (it comes last, so the matching one above is preferred).
  icons: {
    icon: [
      {
        url: "/icons/favicon-light.png",
        type: "image/png",
        sizes: "64x64",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/icons/favicon-dark.png",
        type: "image/png",
        sizes: "64x64",
        media: "(prefers-color-scheme: dark)",
      },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // The colour of the browser's own bar, for a phone set to light or to dark.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#5B2BD6" },
    { media: "(prefers-color-scheme: dark)", color: "#0F0B1D" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // suppressHydrationWarning: the script below sets data-theme before React starts, which is on purpose.
    <html lang="en" className={jakarta.variable} suppressHydrationWarning>
      <head>
        {/* Sets light or dark before the page is drawn, so there is no flash. The text is fixed in our own code. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript() }} />
      </head>
      <body className="font-sans">{children}</body>
    </html>
  );
}
