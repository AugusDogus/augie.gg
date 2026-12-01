"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import depth from "~/assets/flight-depth.png";
import poster from "~/assets/flight-poster.avif";
import type { Flight } from "~/lib/flight/page";
import artwork from "../../public/flight4cover_redux_spread.jpg";

/**
 * The poster as markup, because its fade must not wait for hydration: it
 * runs from the image's own load event. An image that loaded before the
 * first paint (a repeat visit) just shows.
 */
const POSTER = `<img src="${poster.src}" alt="" fetchpriority="high" onload="performance.getEntriesByType('paint').length&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&this.animate({opacity:[0,1]},{duration:450,easing:'ease-out'})">`;

// The persistent root background and the home dock share one motion preference.
let paused = false;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function subscribeMotion(listener: () => void) {
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}
/** The running painting, for whatever on the page has something to tell it. */
let live: Flight | null = null;
/** Something on the page went well: the whales in view flick their flukes. */
export function cheer() {
  live?.cheer();
}
/** Pauses or resumes the artwork; shared by the dock and the command menu. */
export function toggleAnimation() {
  paused = !paused;
  listeners.forEach((listener) => listener());
}

export function usePlaying() {
  const userPaused = useSyncExternalStore(
    subscribe,
    () => paused,
    () => false,
  );
  const reduced = useSyncExternalStore(
    subscribeMotion,
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
  return { playing: !userPaused && !reduced, reduced };
}

/**
 * The painting behind every page: its poster, and over it the artwork with
 * depth parallax (img-auto-parallax, WebGPU). The depth map is precomputed
 * (src/assets/flight-depth.png), so no model loads in the browser. The art
 * follows the pointer anywhere on the page, or the phone's tilt; browsers
 * without WebGPU keep the poster.
 */
export function FlightBackground() {
  const host = useRef<HTMLDivElement>(null);
  const parallax = useRef<HTMLElement | null>(null);
  const { playing: active } = usePlaying();
  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
    parallax.current?.toggleAttribute("disabled", !active);
  }, [active]);
  useEffect(() => {
    let disposed = false;
    let element: HTMLElement | null = null;
    let askGyro: (() => void) | null = null;
    let stopSteering: (() => void) | null = null;
    void import("img-auto-parallax").then(
      ({
        defineImgAutoParallax,
        getGyroPermission,
        requestGyroPermission,
        ImgAutoParallaxElement,
      }) => {
        if (disposed || !host.current) return;
        defineImgAutoParallax();
        const parallaxArt = new ImgAutoParallaxElement();
        element = parallaxArt;
        parallaxArt.src = artwork.src;
        parallaxArt.srcDepth = depth.src;
        parallaxArt.alt = "";
        parallaxArt.idle = "sway";
        parallaxArt.focusDepth = 0.3;
        // A phone shows the art as a short strip, where 3% of its height is a
        // few px: push it further there, and ease the tilt sensor's jitter
        // out over a longer time constant, since the push magnifies it.
        const phone = matchMedia("(max-width: 1000px)").matches;
        parallaxArt.strength = phone ? 0.06 : 0.03;
        parallaxArt.smoothing = phone ? 450 : 150;
        // Steered here rather than by the element's own triggers: its
        // page-hover only moves the art while the pointer is over it, and on
        // desktop the pointer mostly sits over the text column beside it.
        parallaxArt.trigger = "manual";
        parallaxArt.disabled = !activeRef.current;
        parallaxArt.addEventListener("parallax-error", (event) =>
          console.warn(
            "The parallax artwork could not run. The poster remains in place.",
            event,
          ),
        );
        host.current.append(parallaxArt);
        parallax.current = parallaxArt;
        stopSteering = phone
          ? steerByTilt(parallaxArt)
          : steerByPointer(parallaxArt);
        // iOS shares the tilt only once asked from a tap, and the art takes no taps.
        if (getGyroPermission() === "prompt") {
          askGyro = () => void requestGyroPermission();
          document.addEventListener("click", askGyro, { once: true });
        }
      },
    );
    return () => {
      disposed = true;
      if (askGyro) document.removeEventListener("click", askGyro);
      stopSteering?.();
      element?.remove();
      parallax.current = null;
    };
  }, []);
  return (
    <div className="artwork" aria-hidden="true">
      <div
        className="artwork-poster"
        dangerouslySetInnerHTML={{ __html: POSTER }}
      />
      <div ref={host} className="artwork-poster artwork-parallax" />
    </div>
  );
}

/** Degrees of tilt from the resting angle that reach the full shift. */
const TILT_RANGE = 18;
/** How far the resting angle follows the held angle per sensor reading. */
const REST_FOLLOW = 0.02;
/**
 * Vertical input moves the art less than sideways input: the whale's hull and
 * the cloud line are long horizontal edges, and a vertical shift smears the
 * whole length of them.
 */
const VERTICAL_GAIN = 0.35;

/**
 * Steers the art from the phone's tilt, as the element's own `gyro` trigger
 * does, but with the vertical axis damped. Returns the unsubscribe.
 */
type Steerable = { setPointer(x: number | null, y?: number): void };

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

function steerByTilt(art: Steerable) {
  let rest: [number, number] | null = null;
  const onTilt = (event: DeviceOrientationEvent) => {
    if (event.beta === null || event.gamma === null) return;
    const angle = (((screen.orientation?.angle ?? 0) % 360) + 360) % 360;
    const [x, y] =
      angle === 90
        ? [event.beta, -event.gamma]
        : angle === 270
          ? [-event.beta, event.gamma]
          : angle === 180
            ? [-event.gamma, -event.beta]
            : [event.gamma, event.beta];
    rest ??= [x, y];
    rest[0] += (x - rest[0]) * REST_FOLLOW;
    rest[1] += (y - rest[1]) * REST_FOLLOW;
    art.setPointer(
      clamp((x - rest[0]) / TILT_RANGE),
      clamp((y - rest[1]) / TILT_RANGE) * VERTICAL_GAIN,
    );
  };
  window.addEventListener("deviceorientation", onTilt);
  return () => window.removeEventListener("deviceorientation", onTilt);
}

/**
 * Steers the art from the mouse anywhere in the window, with the vertical
 * axis damped; leaving the window lets it sway again. Returns the unsubscribe.
 */
function steerByPointer(art: Steerable) {
  const onMove = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    art.setPointer(
      clamp((event.clientX / innerWidth) * 2 - 1),
      clamp((event.clientY / innerHeight) * 2 - 1) * VERTICAL_GAIN,
    );
  };
  const onLeave = () => art.setPointer(null);
  window.addEventListener("pointermove", onMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  return () => {
    window.removeEventListener("pointermove", onMove);
    document.documentElement.removeEventListener("pointerleave", onLeave);
  };
}
