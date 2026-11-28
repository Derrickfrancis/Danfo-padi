import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { ALLOW_SEARCH_ENGINES, buildRobotsMeta } from "@/lib/site";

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
  robots: buildRobotsMeta(ALLOW_SEARCH_ENGINES),
  description:
    "Know which bus or keke to take, how much to pay, and how to get there.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#5B2BD6",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={jakarta.variable}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
