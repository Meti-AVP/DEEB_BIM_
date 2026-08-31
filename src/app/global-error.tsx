"use client";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#07080c", color: "#f5f2ee", fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh" }}>
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontSize: 28, marginBottom: 8 }}>Something went wrong</h1>
          <p style={{ color: "#b8b3ac" }}>An unexpected error occurred. {error.digest ? `(${error.digest})` : ""}</p>
          <button onClick={() => reset()} style={{ marginTop: 20, background: "#f0440f", color: "#fff", border: 0, padding: "12px 22px", borderRadius: 12, fontWeight: 600, cursor: "pointer" }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
