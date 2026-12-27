"use client";
import { create } from "zustand";
import { useEffect, useState } from "react";
import { Link } from "@/lib/i18n/navigation";
import { createTimer, createStopwatch, getTimerRemaining, getStopwatchElapsed } from "@/lib/converter/timer";
import { toolHref } from "@/lib/navigation/routes";
import { useTranslations } from "next-intl";

export const useClocks = create(() => ({
  mode: "stopwatch" as "timer" | "stopwatch",
  timer: createTimer(300000),
  stopwatch: createStopwatch(),
  hours: "0",
  minutes: "5",
  seconds: "0",
}));
export function TimerLink({ pathname }: { pathname: string }) {
  const t = useTranslations("tools");
  const { timer, stopwatch } = useClocks();
  const [now, setNow] = useState(() => Date.now());
  const countdown = timer.status === "running";
  const active =
    (countdown || stopwatch.status === "running") && !pathname.includes("/tools/stopwatch-timer");
  const seconds = countdown
    ? Math.ceil(getTimerRemaining(timer, now) / 1000)
    : Math.floor(getStopwatchElapsed(stopwatch, now) / 1000);
  const ticking = active && (!countdown || seconds > 0);
  useEffect(() => {
    if (!ticking) return;
    queueMicrotask(() => setNow(Date.now()));
    const interval = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(interval);
  }, [ticking]);
  if (!active) return null;
  return (
    <Link
      href={toolHref("stopwatch-timer", pathname)}
      onClick={() => useClocks.setState({ mode: countdown ? "timer" : "stopwatch" })}
      className="fixed end-4 top-[calc(env(safe-area-inset-top)+3.8rem)] z-40 rounded-full border bg-card px-4 py-2 font-mono text-sm tabular-nums shadow-md"
      aria-label={t("stopwatch-timer.name")}
    >
      {countdown ? "⏳" : "⏱"} {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </Link>
  );
}
