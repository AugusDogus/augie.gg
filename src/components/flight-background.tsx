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
    void import("img-auto-parallax").then(
      ({ defineImgAutoParallax, getGyroPermission, requestGyroPermission }) => {
        if (disposed || !host.current) return;
        defineImgAutoParallax();
        element = document.createElement("img-auto-parallax");
        element.setAttribute("src", artwork.src);
        element.setAttribute("src-depth", depth.src);
        element.setAttribute("alt", "");
        element.setAttribute("trigger", "page-hover gyro");
        element.setAttribute("idle", "sway");
        // A phone shows the art as a short strip, where 3% of its height is a
        // few px: push it further there, and ease the tilt sensor's jitter
        // out over a longer time constant, since the push magnifies it.
        const phone = matchMedia("(max-width: 1000px)").matches;
        element.setAttribute("strength", phone ? "0.06" : "0.03");
        element.setAttribute("smoothing", phone ? "450" : "150");
        element.setAttribute("focus-depth", "0.3");
        element.toggleAttribute("disabled", !activeRef.current);
        element.addEventListener("parallax-error", (event) =>
          console.warn(
            "The parallax artwork could not run. The poster remains in place.",
            event,
          ),
        );
        host.current.append(element);
        parallax.current = element;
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
