"use client";

// Used only if the page frame itself breaks. It replaces the whole page, so it must bring its own
// <html> and <body>, and it cannot rely on the app's styles, which may be what failed to load.
export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily: "system-ui, sans-serif",
          background: "#ffffff",
          color: "#1e1433",
        }}
      >
        <main
          style={{
            maxWidth: 430,
            margin: "0 auto",
            padding: "96px 24px",
            textAlign: "center",
          }}
        >
          <h1 style={{ fontSize: 26, margin: "0 0 12px" }}>
            Something went wrong
          </h1>
          <p style={{ color: "#6b5f85", lineHeight: 1.5, margin: "0 0 24px" }}>
            The app could not start. Please try again.
          </p>
          <button
            type="button"
            onClick={() => unstable_retry()}
            style={{
              height: 52,
              padding: "0 32px",
              border: 0,
              borderRadius: 16,
              background: "#5b2bd6",
              color: "#ffffff",
              fontSize: 16,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
          {error.digest && (
            <p style={{ color: "#6b5f85", fontSize: 12, marginTop: 24 }}>
              Reference: {error.digest}
            </p>
          )}
        </main>
      </body>
    </html>
  );
}
