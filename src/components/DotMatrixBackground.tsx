import * as React from "react";

interface DotMatrixBackgroundProps {
  theme: "dark" | "light";
}

interface ParticleDot {
  ox: number;
  oy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  base: number;
  phase: number;
}

/**
 * Interactive monochrome dot-matrix particle canvas:
 * - Pure white blocks on dark canvas; crisp charcoal blocks on light canvas.
 * - Cursor proximity repels blocks like spring particles with a soft monochrome glow.
 * - Continuous diagonal wave pattern animates smoothly when cursor is static or away.
 */
export function DotMatrixBackground({ theme }: DotMatrixBackgroundProps) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    const gap = 24;
    const baseSize = 3.5;
    const influenceRadius = 165;

    let dots: ParticleDot[] = [];
    let width = window.innerWidth;
    let height = window.innerHeight;

    const pointer = {
      x: -9999,
      y: -9999,
      active: false,
      lastMoveAt: 0,
    };

    const buildGrid = () => {
      const dpr = window.devicePixelRatio || 1;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      dots = [];
      for (let y = gap / 2; y < height; y += gap) {
        for (let x = gap / 2; x < width; x += gap) {
          const r = Math.random();
          const base = r > 0.88 ? 0.34 : r > 0.6 ? 0.18 : 0.09;
          dots.push({
            ox: x,
            oy: y,
            x,
            y,
            vx: 0,
            vy: 0,
            base,
            phase: (x * 0.018 + y * 0.018) % (Math.PI * 2),
          });
        }
      }
    };

    const onPointerMove = (e: MouseEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
      pointer.lastMoveAt = performance.now();
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const draw = (now: number) => {
      const t = now / 1000;
      ctx.clearRect(0, 0, width, height);

      const isDark = theme === "dark";
      const timeSinceMove = now - pointer.lastMoveAt;
      const motionStrength = pointer.active
        ? Math.max(0.28, 1 - Math.max(0, timeSinceMove - 400) / 1400)
        : 0;

      // Soft monochrome cursor glow
      if (pointer.active) {
        const auraRadius = 210;
        const grad = ctx.createRadialGradient(
          pointer.x,
          pointer.y,
          0,
          pointer.x,
          pointer.y,
          auraRadius
        );
        if (isDark) {
          grad.addColorStop(
            0,
            `rgba(255, 255, 255, ${(0.1 * motionStrength + 0.03).toFixed(3)})`
          );
          grad.addColorStop(
            0.55,
            `rgba(255, 255, 255, ${(0.03 * motionStrength).toFixed(3)})`
          );
          grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        } else {
          grad.addColorStop(
            0,
            `rgba(24, 24, 27, ${(0.08 * motionStrength + 0.02).toFixed(3)})`
          );
          grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        }
        ctx.fillStyle = grad;
        ctx.fillRect(
          pointer.x - auraRadius,
          pointer.y - auraRadius,
          auraRadius * 2,
          auraRadius * 2
        );
      }

      const rgb = isDark ? "255, 255, 255" : "24, 24, 27";

      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];

        const wave1 = Math.sin(d.ox * 0.013 + d.oy * 0.011 - t * 1.5);
        const wave2 = Math.cos(d.ox * 0.009 - d.oy * 0.015 + t * 1.0);
        const waveEnergy = Math.max(0, (wave1 + wave2) * 0.5);

        let hoverBoost = 0;
        if (pointer.active) {
          const dx = d.x - pointer.x;
          const dy = d.y - pointer.y;
          const distSq = dx * dx + dy * dy;

          if (distSq < influenceRadius * influenceRadius && distSq > 0.001) {
            const dist = Math.sqrt(distSq);
            const falloff = 1 - dist / influenceRadius;
            hoverBoost = falloff * falloff;

            const push = falloff * 2.6 * motionStrength;
            d.vx += (dx / dist) * push;
            d.vy += (dy / dist) * push;
          }
        }

        const driftX = Math.sin(t * 0.9 + d.phase) * 0.7;
        const driftY = Math.cos(t * 0.85 + d.phase) * 0.7;
        d.vx += (d.ox + driftX - d.x) * 0.085;
        d.vy += (d.oy + driftY - d.y) * 0.085;
        d.vx *= 0.82;
        d.vy *= 0.82;
        d.x += d.vx;
        d.y += d.vy;

        const size = baseSize + hoverBoost * 2.6 + waveEnergy * 0.9;
        const alpha = isDark
          ? Math.min(0.95, d.base + waveEnergy * 0.3 + hoverBoost * 0.65)
          : Math.min(0.8, d.base * 1.35 + waveEnergy * 0.25 + hoverBoost * 0.55);

        ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
        const half = size / 2;
        ctx.fillRect(d.x - half, d.y - half, size, size);
      }

      animId = window.requestAnimationFrame(draw);
    };

    buildGrid();
    animId = window.requestAnimationFrame(draw);
    window.addEventListener("resize", buildGrid);
    window.addEventListener("mousemove", onPointerMove, { passive: true });
    window.addEventListener("mouseleave", onPointerLeave);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener("resize", buildGrid);
      window.removeEventListener("mousemove", onPointerMove);
      window.removeEventListener("mouseleave", onPointerLeave);
    };
  }, [theme]);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        backgroundColor: "var(--canvas-bg)",
      }}
    >
      <canvas ref={canvasRef} className="h-full w-full" />
      <div
        className="absolute inset-0"
        style={{
          background:
            theme === "dark"
              ? "radial-gradient(circle at 50% 50%, rgba(9,9,11,0.38) 0%, rgba(9,9,11,0.12) 48%, rgba(9,9,11,0.72) 100%)"
              : "radial-gradient(circle at 50% 50%, rgba(244,244,245,0.32) 0%, rgba(244,244,245,0.08) 52%, rgba(228,228,231,0.65) 100%)",
        }}
      />
    </div>
  );
}
