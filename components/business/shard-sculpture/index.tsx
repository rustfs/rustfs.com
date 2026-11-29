"use client";

import { Maximize, Minimize, Pause, Play, RotateCcw, StepForward } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { createRenderer, HEIGHT, initialCamera, WIDTH, type Point } from "./scene";
import styles from "./stage.module.css";
import {
  DRIVES,
  advance,
  createStory,
  describe,
  nextBeat,
  returning,
  seek,
  type Beat,
  type Story,
} from "./workload";

const chapters = [
  { beat: "write", label: "Write" },
  { beat: "encode", label: "Encode 4+2" },
  { beat: "distribute", label: "Distribute" },
  { beat: "loss", label: "Heal" },
] as const;

type Chapter = (typeof chapters)[number]["beat"];
type Controls = {
  playback: () => void;
  replay: () => void;
  chapter: (target: Chapter) => void;
};

function status(story: Story, paused: boolean, reduced = false) {
  return {
    beat: story.beat,
    paused,
    reduced,
    message: describe(story),
  };
}

export default function ShardSculpture({ children }: { children: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const controls = useRef<Controls | null>(null);
  const [state, setState] = useState(() => status(createStory(), true));
  const [ready, setReady] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [fullScreen, setFullScreen] = useState(false);
  const [allowFullScreen, setAllowFullScreen] = useState(false);
  const helpId = useId();

  useEffect(() => {
    const button = surface.current,
      element = canvas.current;
    const ctx = element?.getContext("2d");
    if (!button || !element || !ctx) return;
    const renderer = createRenderer(ctx);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let story = createStory();
    let paused = motion.matches;
    if (paused) seek(story, "encode", true);
    const camera = { ...initialCamera },
      target = { ...initialCamera };
    const framing = { yaw: 0, pitch: 0 };
    let rotated = false;
    let hovered: number | null = null;
    let hoverPoint: Point | null = null;
    let pressed: number | null = null;
    let selected: number | null = null;
    let drag: { id: number; x: number; y: number; yaw: number; pitch: number; moved: boolean } | null = null;
    let announceRepair = false;
    let suppressClick = false,
      visible = false,
      painted = false;
    let frame = 0,
      lastTime = 0;
    let dark = document.documentElement.classList.contains("dark");

    function publish(announce = false) {
      setState(status(story, paused, motion.matches));
      if (announce) setAnnouncement(describe(story));
    }
    function requestDraw() {
      if (visible && !document.hidden && !frame) frame = requestAnimationFrame(draw);
    }
    function draw(now: number) {
      frame = 0;
      const dt = lastTime ? Math.min(80, now - lastTime) : 0;
      // Idle playback runs at 30 fps. Dragging follows the display refresh rate.
      if (!paused && !drag && lastTime && dt < 31) {
        requestDraw();
        return;
      }
      lastTime = now;
      const ease = motion.matches ? 1 : 1 - Math.exp(-dt / 60);
      const approach = (v: number, end: number) => (Math.abs(v - end) < 0.001 ? end : v + (end - v) * ease);
      camera.yaw = approach(camera.yaw, target.yaw);
      camera.pitch = approach(camera.pitch, target.pitch);
      const previous = story.beat;
      const wasReturning = returning(story);
      if (!paused) advance(story, dt);
      if (!paused && !rotated && !drag && hovered === null) {
        // The orbit settles when the visitor takes the sculpture in hand.
        const close = story.beat === "encode" || story.beat === "rebuild";
        const follow = 1 - Math.exp(-dt / 650);
        framing.yaw += ((close ? 0.08 : -0.035) - framing.yaw) * follow;
        framing.pitch += ((close ? 0.045 : 0) - framing.pitch) * follow;
      }
      if (previous === "restore" && story.beat === "write") selected = null;
      button?.toggleAttribute("data-on-shard", hovered !== null);
      const settling = renderer.draw(
        { yaw: camera.yaw + framing.yaw, pitch: camera.pitch + framing.pitch },
        story,
        hovered,
        selected,
        motion.matches ? 10000 : dt,
        dark,
      );
      if (!painted || previous !== story.beat || wasReturning !== returning(story)) {
        publish(announceRepair);
        if (wasReturning && !returning(story)) announceRepair = false;
      }
      if (!painted) {
        painted = true;
        setReady(true);
        setAllowFullScreen(document.fullscreenEnabled);
      }
      if (!paused || settling || camera.yaw !== target.yaw || camera.pitch !== target.pitch) requestDraw();
      else lastTime = 0;
    }

    function change(beat: Beat, slot?: number, section: number | null = null) {
      selected = section;
      seek(story, beat, paused, slot);
      hovered = null;
      announceRepair = beat === "loss";
      publish(true);
      requestDraw();
    }

    controls.current = {
      playback() {
        if (motion.matches) {
          if (story.beat === "restore") selected = null;
          nextBeat(story, true);
        } else paused = !paused;
        lastTime = 0;
        publish(true);
        requestDraw();
      },
      replay() {
        story = createStory();
        announceRepair = false;
        selected = null;
        renderer.scatter();
        Object.assign(target, initialCamera);
        framing.yaw = framing.pitch = 0;
        rotated = false;
        paused = motion.matches;
        if (paused) seek(story, "write", true);
        hovered = null;
        lastTime = 0;
        publish(true);
        requestDraw();
      },
      chapter: (beat) => change(beat),
    };

    function resize() {
      if (!element) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      element.width = Math.max(1, Math.round(element.clientWidth * dpr));
      element.height = Math.max(1, Math.round(element.clientHeight * dpr));
      requestDraw();
    }
    function visibilityChanged() {
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
      requestDraw();
    }
    const events = new AbortController();
    const options = { signal: events.signal };
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      visibilityChanged();
    });
    visibility.observe(element);
    const size = new ResizeObserver(resize);
    size.observe(element);
    const theme = new MutationObserver(() => {
      dark =
        document.fullscreenElement === stage.current || document.documentElement.classList.contains("dark");
      requestDraw();
    });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("visibilitychange", visibilityChanged, options);
    document.addEventListener(
      "fullscreenchange",
      () => {
        const expanded = document.fullscreenElement === stage.current;
        setFullScreen(expanded);
        dark = expanded || document.documentElement.classList.contains("dark");
        requestDraw();
      },
      options,
    );
    motion.addEventListener(
      "change",
      () => {
        paused = motion.matches;
        hovered = null;
        if (paused && story.beat === "assemble") seek(story, "encode", true);
        lastTime = 0;
        publish();
        requestDraw();
      },
      options,
    );

    const limitPitch = (angle: number) => Math.max(-0.55, Math.min(0.93, angle));
    const pointAt = (x: number, y: number) => {
      const rect = button.getBoundingClientRect();
      return { x: ((x - rect.left) * WIDTH) / rect.width, y: ((y - rect.top) * HEIGHT) / rect.height };
    };
    button.addEventListener(
      "pointerdown",
      (event) => {
        if (!event.isPrimary || event.button !== 0) return;
        suppressClick = false;
        const underPointer = renderer.pick(pointAt(event.clientX, event.clientY));
        pressed = event.pointerType === "touch" ? underPointer : (hovered ?? underPointer);
        if (event.pointerType === "touch") hovered = null;
        drag = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          yaw: target.yaw,
          pitch: target.pitch,
          moved: false,
        };
        button.setPointerCapture(event.pointerId);
      },
      options,
    );
    button.addEventListener(
      "pointermove",
      (event) => {
        if (!event.isPrimary) return;
        if (drag && drag.id === event.pointerId) {
          const dx = event.clientX - drag.x,
            dy = event.clientY - drag.y;
          if (!drag.moved && Math.hypot(dx, dy) < 5) return;
          drag.moved = true;
          rotated = true;
          hovered = null;
          target.yaw = drag.yaw - (dx / button.clientWidth) * Math.PI * 1.6;
          target.pitch = limitPitch(drag.pitch + (dy / button.clientHeight) * 1.5);
        } else if (event.pointerType !== "touch") {
          const point = pointAt(event.clientX, event.clientY);
          // A tile lifts towards the cursor. Its original spot remains clickable while the hand rests.
          if (
            hovered === null ||
            !hoverPoint ||
            Math.hypot(point.x - hoverPoint.x, point.y - hoverPoint.y) > 8
          ) {
            hovered = renderer.pick(point);
            hoverPoint = point;
          }
        }
        requestDraw();
      },
      options,
    );
    button.addEventListener(
      "pointerleave",
      () => {
        hovered = null;
        requestDraw();
      },
      options,
    );
    const endDrag = (event: PointerEvent) => {
      if (drag?.id !== event.pointerId) return;
      suppressClick = drag.moved || event.type === "pointercancel";
      drag = null;
    };
    button.addEventListener("pointerup", endDrag, options);
    button.addEventListener("pointercancel", endDrag, options);
    button.addEventListener("lostpointercapture", endDrag, options);
    button.addEventListener(
      "click",
      (event) => {
        if (!event.detail) {
          change("loss", (story.op.missing + 1) % DRIVES);
          return;
        }
        if (suppressClick) return;
        const hit = pressed ?? renderer.pick(pointAt(event.clientX, event.clientY));
        pressed = null;
        if (hit !== null) change("loss", renderer.slotFor(story.op.row, hit), hit);
      },
      options,
    );
    button.addEventListener(
      "keydown",
      (event) => {
        if (/^[1-6]$/.test(event.key)) {
          event.preventDefault();
          change("loss", Number(event.key) - 1);
          return;
        }
        switch (event.key) {
          case "ArrowLeft":
            target.yaw -= Math.PI / 12;
            break;
          case "ArrowRight":
            target.yaw += Math.PI / 12;
            break;
          case "ArrowUp":
            target.pitch = limitPitch(target.pitch + 0.1);
            break;
          case "ArrowDown":
            target.pitch = limitPitch(target.pitch - 0.1);
            break;
          default:
            return;
        }
        event.preventDefault();
        rotated = true;
        requestDraw();
      },
      options,
    );

    return () => {
      cancelAnimationFrame(frame);
      events.abort();
      controls.current = null;
      size.disconnect();
      visibility.disconnect();
      theme.disconnect();
    };
  }, []);

  async function toggleFullScreen() {
    try {
      if (document.fullscreenElement === stage.current) await document.exitFullscreen();
      else await stage.current?.requestFullscreen();
    } catch {
      setAllowFullScreen(false);
    }
  }
  const playLabel = state.reduced
    ? "Next simulation step"
    : state.paused
      ? "Play simulation"
      : "Pause simulation";
  const chapter = state.beat === "rebuild" || state.beat === "restore" ? "loss" : state.beat;
  return (
    <div ref={stage} className={cn(styles.stage, "grid gap-y-5 lg:block", fullScreen && "dark")}>
      <div
        className={cn(
          styles.composition,
          "contents lg:grid lg:grid-cols-[0.94fr_1.06fr] lg:items-center lg:gap-4",
        )}
      >
        {children}
        <figure
          className={cn(styles.figure, "relative order-3 mx-auto w-full max-w-[690px] lg:order-none")}
          data-phase={state.beat}
        >
          {ready && (
            <div className={styles.toolbar} role="group" aria-label="Storage simulation">
              <div className={styles.chapters} role="group" aria-label="Workload stages">
                {chapters.map((item) => (
                  <button
                    type="button"
                    key={item.beat}
                    data-block-hover="compact"
                    aria-label={item.label}
                    title={item.label}
                    aria-pressed={chapter === item.beat}
                    onClick={() => controls.current?.chapter(item.beat)}
                  >
                    <span aria-hidden="true" />
                  </button>
                ))}
              </div>
              <div className={styles.actions}>
                <button
                  type="button"
                  aria-label="Replay simulation"
                  title="Replay simulation"
                  onClick={() => controls.current?.replay()}
                >
                  <RotateCcw />
                </button>
                <button
                  type="button"
                  aria-label={playLabel}
                  title={playLabel}
                  onClick={() => controls.current?.playback()}
                >
                  {state.reduced ? <StepForward /> : state.paused ? <Play /> : <Pause />}
                </button>
                {allowFullScreen && (
                  <button
                    type="button"
                    onClick={toggleFullScreen}
                    aria-label={fullScreen ? "Exit full screen" : "Enter full screen"}
                    title={fullScreen ? "Exit full screen" : "Enter full screen"}
                  >
                    {fullScreen ? <Minimize /> : <Maximize />}
                  </button>
                )}
              </div>
            </div>
          )}
          <button
            ref={surface}
            type="button"
            disabled={!ready}
            aria-label={ready ? "Simulate a shard failure" : "A cube of data blocks"}
            aria-describedby={helpId}
            className="relative block aspect-[640/480] w-full cursor-grab touch-pan-y touch-pinch-zoom select-none active:cursor-grabbing"
          >
            <canvas
              ref={canvas}
              width={WIDTH}
              height={HEIGHT}
              aria-hidden="true"
              className="absolute inset-0 block size-full"
            />
            <span aria-hidden="true" data-ready={ready} className={styles.poster} />
          </button>
          <figcaption id={helpId} className="sr-only">
            A cube of data blocks encodes and repairs itself. Drag or use the arrow keys to rotate. Activate
            a block or press 1 through 6 to trigger a repair.
          </figcaption>
          <span className="sr-only">{state.message}</span>
          <span className="sr-only" aria-live="polite" aria-atomic="true">
            {announcement}
          </span>
        </figure>
      </div>
    </div>
  );
}
