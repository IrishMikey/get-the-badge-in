"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { badges } from "./badges";

const n = badges.length;
// Three copies of the list: we live in the middle one and silently jump back
// into it whenever a swipe settles in an outer copy, so swiping never ends.
const COPIES = 3;
const slides = Array.from({ length: COPIES }, (_, copy) => badges.map((b) => ({ ...b, copy }))).flat();
const wrap = (i: number) => ((i % n) + n) % n;

// "manual" = user tapped the button, "auto" = phone rotated to landscape
type FullscreenMode = false | "manual" | "auto";

export default function BadgeCarousel() {
  const rootRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const rawRef = useRef(n); // position in the tripled list
  const widthRef = useRef(0);
  const [index, setIndex] = useState(0);
  const [missing, setMissing] = useState<Record<string, boolean>>({});
  const [fullscreen, setFullscreen] = useState<FullscreenMode>(false);
  const [rotateHint, setRotateHint] = useState(false);
  const modeRef = useRef<FullscreenMode>(false);
  modeRef.current = fullscreen;

  const jumpTo = useCallback((raw: number) => {
    const track = trackRef.current;
    if (!track) return;
    rawRef.current = raw;
    track.scrollTo({ left: raw * track.clientWidth, behavior: "instant" });
  }, []);

  const goBy = useCallback((delta: number) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollTo({ left: (rawRef.current + delta) * track.clientWidth, behavior: "smooth" });
  }, []);

  // Start in the middle copy
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    widthRef.current = track.clientWidth;
    jumpTo(n);
  }, [jumpTo]);

  // Track active slide from scroll position (touch swipe, trackpad and buttons),
  // and once scrolling settles, recentre into the middle copy.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let settle: ReturnType<typeof setTimeout>;
    const onScroll = () => {
      // Mid-resize the browser fires scrolls at the old offset; the ResizeObserver realigns instead
      if (track.clientWidth !== widthRef.current) return;
      const raw = Math.round(track.scrollLeft / track.clientWidth);
      rawRef.current = raw;
      setIndex(wrap(raw));
      if (raw !== n) setRotateHint(false);
      clearTimeout(settle);
      settle = setTimeout(() => {
        if (rawRef.current < n || rawRef.current >= 2 * n) jumpTo(n + wrap(rawRef.current));
      }, 150);
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(settle);
      track.removeEventListener("scroll", onScroll);
    };
  }, [jumpTo]);

  // Keep the same badge in view when the slide width changes (fullscreen, rotation, resize)
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const ro = new ResizeObserver(() => {
      if (track.clientWidth === widthRef.current) return;
      widthRef.current = track.clientWidth;
      jumpTo(rawRef.current);
    });
    ro.observe(track);
    return () => ro.disconnect();
  }, [jumpTo]);

  const enterFullscreen = useCallback((mode: Exclude<FullscreenMode, false>) => {
    setFullscreen(mode);
    // Native fullscreen hides browser chrome where supported. It needs a user gesture,
    // so it can fail on rotation (and iPhone lacks it) - the CSS overlay covers that case.
    const el = rootRef.current;
    if (el && !document.fullscreenElement && el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
  }, []);

  const exitFullscreen = useCallback(() => {
    setFullscreen(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, []);

  // Rotating a phone to landscape goes fullscreen; rotating back exits
  useEffect(() => {
    const mq = window.matchMedia("(orientation: landscape) and (pointer: coarse)");
    const sync = () => {
      if (mq.matches) enterFullscreen("auto");
      else if (modeRef.current === "auto") exitFullscreen();
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [enterFullscreen, exitFullscreen]);

  // First visit on a phone held upright: suggest rotating, then fade out
  useEffect(() => {
    if (!window.matchMedia("(orientation: portrait) and (pointer: coarse)").matches) return;
    try {
      if (sessionStorage.getItem("rotate-hint-seen")) return;
      sessionStorage.setItem("rotate-hint-seen", "1");
    } catch {}
    const show = setTimeout(() => setRotateHint(true), 800);
    const hide = setTimeout(() => setRotateHint(false), 5800);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, []);

  useEffect(() => {
    if (fullscreen) setRotateHint(false);
  }, [fullscreen]);

  // Leaving native fullscreen (Esc, system back gesture) leaves our mode too
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setFullscreen((mode) => (mode === "manual" ? false : mode));
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Stop the page behind the overlay from scrolling
  useEffect(() => {
    document.documentElement.style.overflow = fullscreen ? "hidden" : "";
  }, [fullscreen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") goBy(1);
      if (e.key === "ArrowLeft") goBy(-1);
      if (e.key === "Escape" && fullscreen) exitFullscreen();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goBy, fullscreen, exitFullscreen]);

  const current = badges[index];

  return (
    <section
      ref={rootRef}
      className={`carousel ${fullscreen ? "is-fullscreen" : ""}`}
      aria-roledescription="carousel"
      aria-label="Badge colourways"
    >
      <div
        className="glow"
        style={{ background: `radial-gradient(circle, ${current.hex}55 0%, transparent 65%)` }}
        aria-hidden
      />

      <div className="track" ref={trackRef}>
        {slides.map((b, i) => (
          <div
            className="slide"
            key={`${b.copy}-${b.id}`}
            role="group"
            aria-roledescription="slide"
            aria-label={`${wrap(i) + 1} of ${n}: ${b.name}`}
            aria-hidden={b.copy !== 1 || undefined}
          >
            {missing[b.id] ? (
              <div className="empty" style={{ borderColor: b.hex }}>
                <span>{b.name}</span>
                <small>/public{b.src}</small>
              </div>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={b.src}
                alt={`${b.name} badge`}
                draggable={false}
                onError={() => setMissing((m) => ({ ...m, [b.id]: true }))}
              />
            )}
          </div>
        ))}
      </div>

      <button
        className={`rotate-hint ${rotateHint ? "show" : ""}`}
        onClick={() => setRotateHint(false)}
        aria-hidden={!rotateHint}
        tabIndex={rotateHint ? 0 : -1}
      >
        <svg className="rotate-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden>
          <rect x="7" y="2" width="10" height="20" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <line x1="11" y1="18.5" x2="13" y2="18.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        Rotate your phone for full screen
      </button>

      {fullscreen !== "auto" && (
        <button
          className="fs-toggle"
          onClick={() => (fullscreen ? exitFullscreen() : enterFullscreen("manual"))}
          aria-label={fullscreen ? "Exit full screen" : "Full screen"}
        >
          {fullscreen ? "✕" : "⤢"}
        </button>
      )}

      <div className="meta">
        <button className="arrow" onClick={() => goBy(-1)} aria-label="Previous">
          ←
        </button>
        <div className="info">
          <p className="name">{current.name}</p>
          <p className="count">
            {String(index + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
          </p>
        </div>
        <button className="arrow" onClick={() => goBy(1)} aria-label="Next">
          →
        </button>
      </div>

      <div className="dots">
        {badges.map((b, i) => (
          <button
            key={b.id}
            className={`dot ${i === index ? "active" : ""}`}
            style={{ background: b.hex }}
            onClick={() => goBy(i - index)}
            aria-label={`Show ${b.name}`}
          />
        ))}
      </div>
    </section>
  );
}
