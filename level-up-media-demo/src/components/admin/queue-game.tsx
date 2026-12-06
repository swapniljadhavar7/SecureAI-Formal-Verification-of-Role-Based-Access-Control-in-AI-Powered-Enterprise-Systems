"use client";

import { useEffect, useRef, useState } from "react";
import { Gamepad2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type Drop = { x: number; y: number; vy: number; r: number; hue: string; caught?: boolean };

const ROUND_SECONDS = 30;
const HUES = ["#4f46e5", "#d97706", "#0891b2", "#db2777"];

/**
 * The reward for an empty queue: a thirty-second round of catching clips,
 * in the rectangle the queue would have filled. Opt-in behind a button,
 * never auto-launched, one Close away from gone -- it's for the moment
 * after "cleared it", not a feature.
 */
export function QueueGame() {
  const [open, setOpen] = useState(false);
  const [score, setScore] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(ROUND_SECONDS);
  const [best, setBest] = useState<number | null>(null);
  const [round, setRound] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    let paddleX = width / 2;
    const paddleW = 96;
    const paddleY = height - 24;
    let drops: Drop[] = [];
    let caught = 0;
    let lastSpawn = 0;
    const start = performance.now();
    let raf = 0;

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      paddleX = Math.max(paddleW / 2, Math.min(width - paddleW / 2, e.clientX - rect.left));
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") paddleX = Math.max(paddleW / 2, paddleX - 28);
      if (e.key === "ArrowRight") paddleX = Math.min(width - paddleW / 2, paddleX + 28);
    };
    canvas.addEventListener("pointermove", onMove);
    window.addEventListener("keydown", onKey);

    const tick = (now: number) => {
      const elapsed = (now - start) / 1000;
      const remaining = Math.max(0, ROUND_SECONDS - elapsed);
      setSecondsLeft(Math.ceil(remaining));

      if (now - lastSpawn > Math.max(260, 700 - elapsed * 12)) {
        lastSpawn = now;
        drops.push({
          x: 20 + Math.random() * (width - 40),
          y: -12,
          vy: 1.6 + Math.random() * 1.4 + elapsed * 0.04,
          r: 10 + Math.random() * 6,
          hue: HUES[Math.floor(Math.random() * HUES.length)],
        });
      }

      ctx.clearRect(0, 0, width, height);
      for (const d of drops) {
        d.y += d.vy;
        if (
          !d.caught &&
          d.y + d.r >= paddleY - 4 &&
          d.y - d.r <= paddleY + 6 &&
          Math.abs(d.x - paddleX) <= paddleW / 2 + d.r
        ) {
          d.caught = true;
          caught++;
          setScore(caught);
        }
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = d.hue;
        ctx.globalAlpha = d.caught ? 0.25 : 1;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      drops = drops.filter((d) => d.y < height + 20 && !(d.caught && d.y > paddleY + 10));

      ctx.fillStyle = "#4f46e5";
      ctx.beginPath();
      ctx.roundRect(paddleX - paddleW / 2, paddleY, paddleW, 10, 5);
      ctx.fill();

      if (remaining > 0) raf = requestAnimationFrame(tick);
      else setBest((b) => (b === null || caught > b ? caught : b));
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointermove", onMove);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, round]);

  function play() {
    setScore(0);
    setSecondsLeft(ROUND_SECONDS);
    setRound((r) => r + 1);
    setOpen(true);
  }

  if (!open) {
    return (
      <div className="relative overflow-hidden rounded-xl border">
        {/* The rows the queue would have held, as ghosts. */}
        <ol className="flex flex-col divide-y opacity-60" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="flex items-center gap-4 px-4 py-3.5">
              <span className="size-9 rounded-full bg-muted" />
              <span className="flex flex-1 flex-col gap-1.5">
                <span className="h-3 w-40 rounded bg-muted" />
                <span className="h-2.5 w-64 rounded bg-muted/70" />
              </span>
            </li>
          ))}
        </ol>
        <div className="absolute inset-0 flex items-center justify-center p-4">
          <div className="flex max-w-sm flex-col items-center gap-3 rounded-xl border bg-card p-6 text-center shadow-dropdown">
            <p className="text-sm font-medium">Queue&rsquo;s empty.</p>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={play}>
                <Gamepad2 className="size-4" />
                Play a round
              </Button>
            </div>
            {best !== null && (
              <p className="text-xs text-muted-foreground tabular-nums">Best this visit: {best}</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  const over = secondsLeft === 0;
  return (
    <div className="relative overflow-hidden rounded-xl border bg-card">
      <div className="flex items-center justify-between px-4 py-2 text-sm">
        <span className="tabular-nums">
          <span className="font-medium">{score}</span> caught · {secondsLeft}s
        </span>
        <div className="flex items-center gap-2">
          {over && (
            <Button variant="outline" size="xs" onClick={play}>
              Again
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => setOpen(false)}
            aria-label="Close game"
          >
            <X className="size-3.5" />
          </Button>
        </div>
      </div>
      <canvas ref={canvasRef} className="block h-64 w-full touch-none select-none" />
      {over && (
        <div className="absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-card to-transparent py-6 text-sm">
          Round over -- {score} clip{score === 1 ? "" : "s"} caught.
        </div>
      )}
    </div>
  );
}
