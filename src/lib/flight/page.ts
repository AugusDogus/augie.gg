/**
 * The page's end of the painting: it owns the two canvases, and tells the
 * renderer's worker their size, where the pointer is, and whether to play.
 * Nothing here draws.
 */
import type { PointerSample } from "./background";
import type { FromRenderer, ToRenderer } from "./protocol";
import { ART_HEIGHT, ART_WIDTH, pointerToArt } from "./viewport";

/**
 * The parallax shift of a point one full depth step from the focus, as a
 * fraction of the painting's height. The composite zooms the painting to
 * 0.94, so a shift stays inside its 3% margin at either edge.
 */
const STRENGTH = 0.03,
  PHONE_STRENGTH = 0.04;
/**
 * Vertical input moves the art less than sideways input: the whale's hull
 * and the cloud line are long horizontal edges, and a vertical shift smears
 * the whole length of them.
 */
const VERTICAL_GAIN = 0.35;
/** Degrees of tilt from the resting angle that reach the full shift. */
const TILT_RANGE = 18;
/** How far the resting angle follows the held angle per sensor reading. */
const REST_FOLLOW = 0.02;

const clamp1 = (value: number) => Math.max(-1, Math.min(1, value));

/**
 * The phone's tilt as a look direction, measured from a resting angle that
 * slowly follows however the phone is held.
 */
class Tilt {
  private rest: [number, number] | null = null;

  constructor(private readonly look: (x: number, y: number) => void) {}

  read({ beta, gamma }: DeviceOrientationEvent) {
    if (beta === null || gamma === null) return;
    const angle = (((screen.orientation?.angle ?? 0) % 360) + 360) % 360;
    const [x, y] =
      angle === 90
        ? [beta, -gamma]
        : angle === 270
          ? [-beta, gamma]
          : angle === 180
            ? [-gamma, -beta]
            : [gamma, beta];
    this.rest ??= [x, y];
    this.rest[0] += (x - this.rest[0]) * REST_FOLLOW;
    this.rest[1] += (y - this.rest[1]) * REST_FOLLOW;
    this.look((x - this.rest[0]) / TILT_RANGE, (y - this.rest[1]) / TILT_RANGE);
  }
}

export type FlightOptions = {
  /** The painting's URL. */
  artwork: string;
  /** Its depth map's URL (grayscale, near is bright), for parallax. */
  depth: string;
  playing: boolean;
  /** The first frame is on the page: the poster can go. */
  onReady: () => void;
  /** The renderer stopped; the canvases are gone and the poster should show. */
  onFailed: (reason: string) => void;
};

export type Flight = {
  setPlaying(value: boolean): void;
  /** Something on the page went well: the whales in view flick their flukes. */
  cheer(): void;
  dispose(): void;
};

/** Whether this browser can draw a page canvas from a worker. */
function supported() {
  return (
    typeof Worker === "function" &&
    typeof HTMLCanvasElement.prototype.transferControlToOffscreen === "function"
  );
}

/**
 * Adds #sky and #sky-gl to `frame` and starts the renderer on them. Null
 * where a worker cannot draw them: the poster stays.
 */
export function startFlight(
  frame: HTMLElement | null,
  { artwork, depth, playing, onReady, onFailed }: FlightOptions,
): Flight | null {
  if (!frame || !supported()) return null;
  // Still frames; and while the art animates, WebGL draws straight onto the
  // second canvas, laid over the first.
  const sky = document.createElement("canvas");
  sky.id = "sky";
  const surface = document.createElement("canvas");
  surface.id = "sky-gl";
  surface.style.visibility = "hidden";
  frame.append(sky, surface);
  const worker = new Worker(new URL("./worker.ts", import.meta.url), {
    type: "module",
  });
  const send = (message: ToRenderer, transfer: Transferable[] = []) =>
    worker.postMessage(message, transfer);
  /** The canvas box in device px, at most 1.5 per CSS px. */
  function size() {
    const rect = sky.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    return {
      width: Math.round(rect.width * ratio),
      height: Math.round(rect.height * ratio),
    };
  }
  /** Pointer in display-art units; off the art or over the UI counts as blocked. */
  function locate(event: PointerEvent): PointerSample {
    const art = pointerToArt(
      sky.getBoundingClientRect(),
      event.clientX,
      event.clientY,
    );
    return {
      ...art,
      blocked:
        (event.target instanceof Element &&
          !!event.target.closest("button,a,input,.material")) ||
        art.x < 0 ||
        art.x > 1 ||
        art.y < 0 ||
        art.y > 1,
      kind:
        event.pointerType === "touch" || event.pointerType === "pen"
          ? event.pointerType
          : "mouse",
      clientX: event.clientX,
      clientY: event.clientY,
      buttons: event.buttons,
      timeStamp: event.timeStamp,
    };
  }
  const move = (event: PointerEvent) => {
    send({ type: "pointer", phase: "move", sample: locate(event) });
    // Touch drags scroll the page; a phone looks around by its tilt instead.
    if (event.pointerType !== "touch")
      look(
        (event.clientX / innerWidth) * 2 - 1,
        (event.clientY / innerHeight) * 2 - 1,
      );
  };
  /** Sends where the viewer looks from, each axis -1..1 from the centre. */
  function look(x: number, y: number) {
    send({
      type: "look",
      x: clamp1(x) * strength * (ART_HEIGHT / ART_WIDTH),
      y: clamp1(y) * strength * VERTICAL_GAIN,
    });
  }
  const tilt = new Tilt(look);
  const tiltListener = (event: DeviceOrientationEvent) => tilt.read(event);
  const down = (event: PointerEvent) => {
    if (event.button === 0)
      send({ type: "pointer", phase: "down", sample: locate(event) });
  };
  const up = (event: PointerEvent) =>
    send({ type: "pointer", phase: "up", sample: locate(event) });
  const cancel = () => send({ type: "cancel" });
  const leave = () => {
    send({ type: "leave" });
    if (!coarse) send({ type: "look", x: 0, y: 0 });
  };
  const visibility = () => send({ type: "hidden", value: document.hidden });
  const observer = new ResizeObserver(() =>
    send({ type: "resize", ...size() }),
  );
  const download = new AbortController();
  const coarse = matchMedia("(pointer: coarse)").matches;
  // A phone shows the art as a short strip, where a small shift is a few px.
  const strength = coarse ? PHONE_STRENGTH : STRENGTH;
  let disposed = false;
  // The renderer compiles its shaders while the painting downloads.
  const offscreenSky = sky.transferControlToOffscreen();
  const offscreenSurface = surface.transferControlToOffscreen();
  send(
    {
      type: "start",
      sky: offscreenSky,
      surface: offscreenSurface,
      ...size(),
      coarse,
      playing,
      hidden: document.hidden,
    },
    [offscreenSky, offscreenSurface],
  );
  function dispose() {
    if (disposed) return;
    disposed = true;
    download.abort();
    observer.disconnect();
    document.removeEventListener("pointermove", move);
    document.removeEventListener("pointerdown", down);
    document.removeEventListener("pointerup", up);
    document.removeEventListener("pointercancel", cancel);
    document.removeEventListener("contextmenu", cancel);
    document.removeEventListener("pointerleave", leave);
    document.removeEventListener("scroll", cancel);
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("blur", leave);
    window.removeEventListener("deviceorientation", tiltListener);
    // Ends the renderer and frees its GPU context with it.
    worker.terminate();
    sky.remove();
    surface.remove();
  }
  function fail(reason: string) {
    if (disposed) return;
    dispose();
    onFailed(reason);
  }
  worker.addEventListener("message", (event: MessageEvent<FromRenderer>) => {
    const message = event.data;
    switch (message.type) {
      case "ready":
        onReady();
        return;
      case "show": {
        const { live } = message;
        surface.style.visibility = live ? "" : "hidden";
        sky.style.visibility = live ? "hidden" : "";
        // Once this swap has painted, the renderer may free the hidden canvas.
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (!disposed) send({ type: "shown", live });
          }),
        );
        return;
      }
      case "failed":
        fail(message.reason);
        return;
      default:
        message satisfies never;
    }
  });
  worker.addEventListener("error", (event) =>
    fail(event.message || "The renderer's script failed to load or run."),
  );

  // The layout's preload already has the painting's request under way.
  const fetchFile = (url: string, what: string) =>
    fetch(url, { signal: download.signal }).then((response) => {
      if (!response.ok)
        throw new Error(
          `The ${what} request for ${url} returned ${response.status}.`,
        );
      return response.blob();
    });
  const depthFile = fetchFile(depth, "depth map").catch((error: unknown) => {
    // Disposed: nothing plays, so there is nothing to tell.
    if (!download.signal.aborted)
      console.warn(
        "The painting's depth map did not load, so it plays without parallax.",
        error,
      );
    return null;
  });
  void Promise.all([fetchFile(artwork, "painting's"), depthFile]).then(
    ([file, depthMap]) => {
      if (!disposed) send({ type: "artwork", file, depth: depthMap });
    },
    (error: unknown) => fail(String(error)),
  );

  observer.observe(sky);
  // Passive and never prevented, so touch scrolling and text selection still win.
  const passive = { passive: true };
  document.addEventListener("pointermove", move, passive);
  document.addEventListener("pointerdown", down, passive);
  document.addEventListener("pointerup", up, passive);
  document.addEventListener("pointercancel", cancel, passive);
  document.addEventListener("contextmenu", cancel, passive);
  document.addEventListener("pointerleave", leave, passive);
  document.addEventListener("scroll", cancel, passive);
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("blur", leave);
  if (coarse) window.addEventListener("deviceorientation", tiltListener);
  return {
    setPlaying(value: boolean) {
      if (!disposed) send({ type: "playing", value });
    },
    cheer() {
      if (!disposed) send({ type: "cheer" });
    },
    dispose,
  };
}
