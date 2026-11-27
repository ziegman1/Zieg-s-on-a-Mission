"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "one-story-read-scale";
const MIN = 0.9;
const MAX = 1.25;
const STEP = 0.05;

function clamp(n: number) {
  return Math.min(MAX, Math.max(MIN, Math.round(n * 100) / 100));
}

export function OneStoryReadingSize() {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const n = Number.parseFloat(raw);
        if (!Number.isNaN(n)) setScale(clamp(n));
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const root = document.querySelector(".one-story-root") as HTMLElement | null;
    if (root) root.style.setProperty("--os-read-scale", String(scale));
    try {
      window.localStorage.setItem(STORAGE_KEY, String(scale));
    } catch {
      /* ignore */
    }
  }, [scale]);

  return (
    <div className="os-read-size" role="group" aria-label="Reading size">
      <span>Text</span>
      <button
        type="button"
        aria-label="Decrease reading size"
        onClick={() => setScale((s) => clamp(s - STEP))}
        disabled={scale <= MIN}
      >
        A−
      </button>
      <button
        type="button"
        aria-label="Increase reading size"
        onClick={() => setScale((s) => clamp(s + STEP))}
        disabled={scale >= MAX}
      >
        A+
      </button>
    </div>
  );
}
