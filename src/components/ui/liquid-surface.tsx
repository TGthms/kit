"use client";

import { lazy, Suspense, useSyncExternalStore } from "react";
import { useLiquidGlassEnabled } from "@/lib/theme/liquid-glass";
import { GlassBoundary } from "./glass-boundary";

const Surface = lazy(() =>
  import("./liquid-glass-controls").then(({ LiquidUnderlay }) => ({ default: LiquidUnderlay })),
);
const desktopQuery = "(min-width: 768px)";
const isDesktop = () => window.matchMedia(desktopQuery).matches;
const no = () => false;
const noopSubscribe = () => () => {};

function subscribeDesktop(onChange: () => void) {
  const query = window.matchMedia(desktopQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Paints only the material. The containing surface owns its controls and
 * remains fully interactive during hydration, style changes and chunk failure. */
export function LiquidSurface({ desktopOnly = false }: { desktopOnly?: boolean }) {
  const enabled = useLiquidGlassEnabled();
  const desktop = useSyncExternalStore(
    desktopOnly && enabled ? subscribeDesktop : noopSubscribe,
    desktopOnly && enabled ? isDesktop : no,
    no,
  );
  if (!enabled || (desktopOnly && !desktop)) return null;
  return (
    <GlassBoundary fallback={null}>
      <Suspense fallback={null}>
        <Surface />
      </Suspense>
    </GlassBoundary>
  );
}
