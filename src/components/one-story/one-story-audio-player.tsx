"use client";

import { useEffect, useId, useRef, useState } from "react";

type Props = {
  src: string;
  title?: string | null;
  listeningLinks?: Array<{ label: string; url: string }>;
  compact?: boolean;
};

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function readDuration(audio: HTMLAudioElement): number {
  const d = audio.duration;
  return Number.isFinite(d) && d > 0 ? d : 0;
}

/**
 * Some browsers report NaN/Infinity duration for M4A until enough media is known.
 * Force a metadata resolve without permanently changing playback position.
 */
function resolveDuration(audio: HTMLAudioElement, apply: (d: number) => void): () => void {
  let cancelled = false;
  const commit = () => {
    if (cancelled) return;
    const d = readDuration(audio);
    if (d > 0) apply(d);
  };

  commit();
  if (readDuration(audio) > 0) return () => {
    cancelled = true;
  };

  const onAny = () => commit();
  audio.addEventListener("loadedmetadata", onAny);
  audio.addEventListener("durationchange", onAny);
  audio.addEventListener("loadeddata", onAny);
  audio.addEventListener("canplay", onAny);

  // WebKit: seek far forward once to materialize duration, then restore.
  const prior = audio.currentTime;
  const wasPaused = audio.paused;
  const onTime = () => {
    if (!Number.isFinite(audio.duration) || audio.duration === Infinity) return;
    audio.removeEventListener("timeupdate", onTime);
    try {
      audio.currentTime = prior;
    } catch {
      /* ignore */
    }
    if (wasPaused) audio.pause();
    commit();
  };
  audio.addEventListener("timeupdate", onTime);
  try {
    if (!Number.isFinite(audio.duration) || audio.duration === Infinity || audio.duration === 0) {
      audio.currentTime = 1e101;
    }
  } catch {
    /* ignore */
  }

  return () => {
    cancelled = true;
    audio.removeEventListener("loadedmetadata", onAny);
    audio.removeEventListener("durationchange", onAny);
    audio.removeEventListener("loadeddata", onAny);
    audio.removeEventListener("canplay", onAny);
    audio.removeEventListener("timeupdate", onTime);
  };
}

export function OneStoryAudioPlayer({
  src,
  title,
  listeningLinks = [],
  compact = false,
}: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const id = useId();
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [current, setCurrent] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    setDuration(0);
    setCurrent(0);
    setPlaying(false);

    const onTime = () => {
      setCurrent(audio.currentTime);
      const d = readDuration(audio);
      if (d > 0) setDuration((prev) => (prev > 0 ? prev : d));
    };
    const onEnded = () => setPlaying(false);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);

    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    const stopResolve = resolveDuration(audio, setDuration);

    // Ensure the element reloads when src changes (M4A metadata).
    audio.load();

    return () => {
      stopResolve();
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
    };
  }, [src]);

  async function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      try {
        await audio.play();
      } catch {
        setPlaying(false);
      }
    } else {
      audio.pause();
    }
  }

  function seek(value: number) {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(value)) return;
    const max = readDuration(audio) || duration;
    const next = max > 0 ? Math.min(Math.max(0, value), max) : Math.max(0, value);
    try {
      audio.currentTime = next;
      setCurrent(next);
    } catch {
      /* some browsers reject seeks before duration is known */
    }
  }

  const knownDuration = duration > 0 ? duration : 0;

  return (
    <div className={`os-audio-player${compact ? " is-compact" : ""}`}>
      <audio
        ref={audioRef}
        preload="metadata"
        playsInline
        // Prefer a source element so M4A is typed as audio/mp4 for broader browser support.
      >
        <source src={src} type="audio/mp4" />
      </audio>
      {title ? <p className="os-audio-title">{title}</p> : null}
      <div className="os-audio-controls">
        <button
          type="button"
          className="os-audio-play"
          aria-label={playing ? "Pause" : "Play"}
          aria-pressed={playing}
          onClick={() => void togglePlay()}
        >
          {playing ? "Pause" : "Play"}
        </button>
        <label className="os-audio-progress" htmlFor={`${id}-seek`}>
          <span className="sr-only">Seek</span>
          <input
            id={`${id}-seek`}
            type="range"
            min={0}
            max={knownDuration || 1}
            step={0.1}
            value={Number.isFinite(current) ? Math.min(current, knownDuration || current) : 0}
            disabled={knownDuration <= 0}
            aria-valuetext={`${formatTime(current)} of ${formatTime(knownDuration)}`}
            onChange={(e) => seek(Number(e.target.value))}
          />
        </label>
        <span className="os-audio-time" aria-live="off">
          {formatTime(current)} / {formatTime(knownDuration)}
        </span>
        <div className="os-audio-volume">
          <button
            type="button"
            className="os-audio-mute"
            aria-label={muted ? "Unmute" : "Mute"}
            aria-pressed={muted}
            onClick={() => setMuted((m) => !m)}
          >
            {muted || volume === 0 ? "Unmute" : "Mute"}
          </button>
          <label htmlFor={`${id}-vol`}>
            <span className="sr-only">Volume</span>
            <input
              id={`${id}-vol`}
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(e) => {
                const v = Number(e.target.value);
                setVolume(v);
                if (v > 0) setMuted(false);
              }}
            />
          </label>
        </div>
      </div>
      {listeningLinks.length > 0 ? (
        <ul className="os-listening-links">
          {listeningLinks.map((link) => (
            <li key={`${link.label}-${link.url}`}>
              <a href={link.url} target="_blank" rel="noreferrer">
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
