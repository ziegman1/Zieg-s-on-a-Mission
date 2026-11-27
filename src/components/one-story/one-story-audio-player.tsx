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
    const onTime = () => setCurrent(audio.currentTime);
    const onMeta = () => setDuration(audio.duration || 0);
    const onEnded = () => setPlaying(false);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("durationchange", onMeta);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("durationchange", onMeta);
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
    audio.currentTime = value;
    setCurrent(value);
  }

  return (
    <div className={`os-audio-player${compact ? " is-compact" : ""}`}>
      <audio ref={audioRef} src={src} preload="metadata" playsInline />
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
            max={duration || 0}
            step={0.1}
            value={Number.isFinite(current) ? current : 0}
            aria-valuetext={`${formatTime(current)} of ${formatTime(duration)}`}
            onChange={(e) => seek(Number(e.target.value))}
          />
        </label>
        <span className="os-audio-time" aria-live="off">
          {formatTime(current)} / {formatTime(duration)}
        </span>
        <label className="os-audio-volume" htmlFor={`${id}-vol`}>
          <span className="sr-only">Volume</span>
          <button
            type="button"
            className="os-audio-mute"
            aria-label={muted ? "Unmute" : "Mute"}
            aria-pressed={muted}
            onClick={() => setMuted((m) => !m)}
          >
            {muted || volume === 0 ? "Unmute" : "Mute"}
          </button>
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
