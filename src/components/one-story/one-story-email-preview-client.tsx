"use client";

import { useMemo, useState } from "react";

export type EmailPreviewPayload = {
  kind: "devotion" | "transactional";
  label: string;
  subject: string;
  previewText: string;
  html: string;
  text: string;
  estimatedHtmlBytes?: number;
  approachesGmailClip?: boolean;
};

type Props = {
  devotionOptions: Array<{ id: string; dayNumber: number; title: string; status: string }>;
  initial: EmailPreviewPayload;
  transactionalOptions: Array<{ id: string; label: string }>;
};

export function OneStoryEmailPreviewClient({
  devotionOptions,
  initial,
  transactionalOptions,
}: Props) {
  const [payload, setPayload] = useState<EmailPreviewPayload>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [width, setWidth] = useState<"desktop" | "mobile">("desktop");
  const [view, setView] = useState<"html" | "text">("html");
  const [darkSim, setDarkSim] = useState(false);
  const [fallbackFonts, setFallbackFonts] = useState(false);
  const [imagesOff, setImagesOff] = useState(false);
  const [selectedDevotionId, setSelectedDevotionId] = useState(devotionOptions[0]?.id ?? "");
  const [selectedTx, setSelectedTx] = useState(transactionalOptions[0]?.id ?? "subscription_confirm");

  const frameWidth = width === "mobile" ? 390 : 680;

  const iframeDoc = useMemo(() => {
    let html = payload.html;
    if (fallbackFonts) {
      html = html.replace(
        /font-family:[^;"]+/gi,
        "font-family:Times New Roman, Times, serif",
      );
    }
    if (imagesOff) {
      html = html.replace(/<img\b[^>]*>/gi, "");
    }
    if (darkSim) {
      html = html.replace(
        /<\/head>/i,
        `<style>
          html, body { filter: invert(1) hue-rotate(180deg) !important; background:#111 !important; }
          img, a[style*="background"] { filter: invert(1) hue-rotate(180deg) !important; }
        </style></head>`,
      );
    }
    return html;
  }, [payload.html, fallbackFonts, imagesOff, darkSim]);

  async function loadDevotion(id: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/one-story/email-preview?devotionId=${encodeURIComponent(id)}`, {
        credentials: "same-origin",
      });
      const data = (await res.json()) as EmailPreviewPayload & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Preview failed");
      setPayload(data);
      setSelectedDevotionId(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Preview failed");
    } finally {
      setLoading(false);
    }
  }

  async function loadTransactional(kind: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/one-story/email-preview?transactional=${encodeURIComponent(kind)}`,
        { credentials: "same-origin" },
      );
      const data = (await res.json()) as EmailPreviewPayload & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Preview failed");
      setPayload(data);
      setSelectedTx(kind);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Preview failed");
    } finally {
      setLoading(false);
    }
  }

  function download(kind: "html" | "text") {
    const blob = new Blob([kind === "html" ? payload.html : payload.text], {
      type: kind === "html" ? "text/html;charset=utf-8" : "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `one-story-email-preview.${kind === "html" ? "html" : "txt"}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      <p
        style={{
          margin: 0,
          padding: "0.75rem 1rem",
          border: "1px solid rgba(182,154,96,0.45)",
          background: "rgba(20,27,34,0.06)",
          fontFamily: "system-ui,sans-serif",
          fontSize: "0.9rem",
        }}
      >
        Admin email design preview · fictional subscriber · nonfunctional manage/unsubscribe tokens ·
        drafts visible only here · no real send
      </p>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "0.75rem 1rem",
          alignItems: "end",
          fontFamily: "system-ui,sans-serif",
          fontSize: "0.85rem",
        }}
      >
        <label style={{ display: "grid", gap: "0.25rem" }}>
          Devotion
          <select
            value={selectedDevotionId}
            onChange={(e) => void loadDevotion(e.target.value)}
            style={{ minWidth: 220, padding: "0.4rem" }}
          >
            {devotionOptions.map((d) => (
              <option key={d.id} value={d.id}>
                Day {String(d.dayNumber).padStart(3, "0")} · {d.title} ({d.status})
              </option>
            ))}
          </select>
        </label>
        <label style={{ display: "grid", gap: "0.25rem" }}>
          Transactional
          <select
            value={selectedTx}
            onChange={(e) => void loadTransactional(e.target.value)}
            style={{ minWidth: 200, padding: "0.4rem" }}
          >
            {transactionalOptions.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={() => setWidth("desktop")} disabled={width === "desktop"}>
          Desktop
        </button>
        <button type="button" onClick={() => setWidth("mobile")} disabled={width === "mobile"}>
          Mobile
        </button>
        <button type="button" onClick={() => setView("html")} disabled={view === "html"}>
          HTML
        </button>
        <button type="button" onClick={() => setView("text")} disabled={view === "text"}>
          Plain text
        </button>
        <label style={{ display: "inline-flex", gap: "0.35rem", alignItems: "center" }}>
          <input type="checkbox" checked={darkSim} onChange={(e) => setDarkSim(e.target.checked)} />
          Simulate dark mode
        </label>
        <label style={{ display: "inline-flex", gap: "0.35rem", alignItems: "center" }}>
          <input
            type="checkbox"
            checked={fallbackFonts}
            onChange={(e) => setFallbackFonts(e.target.checked)}
          />
          Fallback fonts only
        </label>
        <label style={{ display: "inline-flex", gap: "0.35rem", alignItems: "center" }}>
          <input
            type="checkbox"
            checked={imagesOff}
            onChange={(e) => setImagesOff(e.target.checked)}
          />
          Images disabled
        </label>
        <button type="button" onClick={() => download("html")}>
          Download HTML
        </button>
        <button type="button" onClick={() => download("text")}>
          Download plain text
        </button>
      </div>

      {loading ? <p style={{ fontFamily: "system-ui,sans-serif" }}>Loading…</p> : null}
      {error ? (
        <p style={{ color: "#763B35", fontFamily: "system-ui,sans-serif" }}>{error}</p>
      ) : null}

      <dl
        style={{
          margin: 0,
          display: "grid",
          gap: "0.35rem",
          fontFamily: "system-ui,sans-serif",
          fontSize: "0.9rem",
        }}
      >
        <div>
          <dt style={{ display: "inline", fontWeight: 600 }}>Template:</dt>{" "}
          <dd style={{ display: "inline", margin: 0 }}>{payload.label}</dd>
        </div>
        <div>
          <dt style={{ display: "inline", fontWeight: 600 }}>Subject:</dt>{" "}
          <dd style={{ display: "inline", margin: 0 }}>{payload.subject}</dd>
        </div>
        <div>
          <dt style={{ display: "inline", fontWeight: 600 }}>Preview text:</dt>{" "}
          <dd style={{ display: "inline", margin: 0 }}>{payload.previewText || "—"}</dd>
        </div>
        {payload.estimatedHtmlBytes != null ? (
          <div>
            <dt style={{ display: "inline", fontWeight: 600 }}>Estimated HTML size:</dt>{" "}
            <dd style={{ display: "inline", margin: 0 }}>
              {payload.estimatedHtmlBytes.toLocaleString()} bytes
              {payload.approachesGmailClip ? " · approaches Gmail clip threshold" : ""}
            </dd>
          </div>
        ) : null}
      </dl>

      <div style={{ display: "flex", justifyContent: "center" }}>
        {view === "html" ? (
          <iframe
            title="ONE STORY email HTML preview"
            srcDoc={iframeDoc}
            style={{
              width: frameWidth,
              maxWidth: "100%",
              minHeight: 720,
              border: "1px solid #8D9398",
              background: "#141B22",
            }}
          />
        ) : (
          <pre
            style={{
              width: frameWidth,
              maxWidth: "100%",
              minHeight: 720,
              margin: 0,
              padding: "1rem",
              border: "1px solid #8D9398",
              background: "#F4F0E8",
              color: "#343638",
              whiteSpace: "pre-wrap",
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              fontSize: "0.85rem",
              overflow: "auto",
            }}
          >
            {payload.text}
          </pre>
        )}
      </div>
    </div>
  );
}
