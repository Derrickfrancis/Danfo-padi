import Image from "next/image";

// The size of the exported wordmark pictures. Both versions have the same shape.
const WORDMARK = { width: 640, height: 145 };

type LogoProps = {
  // "auto" follows the light or dark theme. "onPurple" is for the purple header, where the white
  // version is right in both themes.
  variant?: "auto" | "onPurple";
  height?: number; // how tall to draw it, in pixels
  className?: string;
};

// The Danfo Padi wordmark. The pictures are small files that ship with the app, so nothing is fetched
// from anywhere else.
export function Logo({
  variant = "auto",
  height = 32,
  className = "",
}: LogoProps) {
  const width = Math.round((height * WORDMARK.width) / WORDMARK.height);
  const size = { width, height, unoptimized: true as const };

  if (variant === "onPurple") {
    return (
      <Image
        src="/brand/danfo-padi-wordmark-on-dark.png"
        alt="Danfo Padi"
        className={className}
        {...size}
      />
    );
  }

  // Both are in the page, and the theme shows one and hides the other. A hidden picture is also
  // hidden from screen readers, so each can carry the same name.
  return (
    <>
      <Image
        src="/brand/danfo-padi-wordmark.png"
        alt="Danfo Padi"
        className={`dark:hidden ${className}`}
        {...size}
      />
      <Image
        src="/brand/danfo-padi-wordmark-on-dark.png"
        alt="Danfo Padi"
        className={`hidden dark:block ${className}`}
        {...size}
      />
    </>
  );
}
