"use client";

import { useClocks } from "@/components/layout/timer-link";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Clock3, RefreshCw, TimerReset } from "lucide-react";
import { AnimatedClock } from "@/components/shared/animated-clock";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  createTimer,
  durationFromHms,
  getStopwatchElapsed,
  getTimerRemaining,
  pauseStopwatch,
  pauseTimer,
  resetStopwatch,
  resetTimer,
  startStopwatch,
  startTimer,
  tickTimer,
  type StopwatchState,
  type TimerState,
} from "@/lib/converter/timer";
import { ToolShell, useHistoryNote } from "./shared";
import { text, toolId } from "./everyday-format";

function durationParts(milliseconds: number) {
  const totalCentiseconds = Math.floor(Math.max(0, milliseconds) / 10);
  const centiseconds = totalCentiseconds % 100;
  const totalSeconds = Math.floor(totalCentiseconds / 100);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);
  return { hours, minutes, seconds, centiseconds };
}

function formatDuration(milliseconds: number, showHours = true) {
  const { hours, minutes, seconds, centiseconds } = durationParts(milliseconds);
  return `${showHours ? `${String(hours).padStart(2, "0")}:` : ""}${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(centiseconds).padStart(2, "0")}`;
}

function clockParts(milliseconds: number) {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60) % 60;
  const hours = Math.floor(totalSeconds / 3600);
  return { hours, minutes, seconds };
}

function formatClock(milliseconds: number) {
  const { hours, minutes, seconds } = clockParts(milliseconds);
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function StopwatchTimer() {
  const t = useTranslations("tools.stopwatch-timer");
  const note = useHistoryNote(toolId("stopwatch-timer"));
  const { mode, stopwatch, timer, hours, minutes, seconds } = useClocks();
  const setMode = (mode: "stopwatch" | "timer") => useClocks.setState({ mode });
  const setTimer = (value: TimerState | ((prev: TimerState) => TimerState)) =>
    useClocks.setState((s) => ({ timer: typeof value === "function" ? value(s.timer) : value }));
  const setStopwatch = (value: StopwatchState | ((prev: StopwatchState) => StopwatchState)) =>
    useClocks.setState((s) => ({ stopwatch: typeof value === "function" ? value(s.stopwatch) : value }));
  const [now, setNow] = useState(() => Date.now());
  const running = mode === "stopwatch" ? stopwatch.status === "running" : timer.status === "running";
  const duration = durationFromHms(Number(hours), Number(minutes), Number(seconds));
  const fieldsLocked = mode === "timer" && timer.status !== "idle";
  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(
      () => {
        const current = Date.now();
        setNow(current);
        if (mode === "timer" && getTimerRemaining(useClocks.getState().timer, current) === 0)
          setTimer((previous) => tickTimer(previous, current));
      },
      mode === "timer" ? 250 : 50,
    );
    return () => window.clearInterval(interval);
  }, [mode, running]);
  const elapsed = getStopwatchElapsed(stopwatch, now);
  const remaining = timer.status === "idle" ? duration : getTimerRemaining(timer, now);
  const stopwatchParts = durationParts(elapsed);
  const timerParts = clockParts(remaining);
  const toggle = (current: number) => {
    setNow(current);
    if (mode === "stopwatch")
      setStopwatch((previous) =>
        previous.status === "running" ? pauseStopwatch(previous, current) : startStopwatch(previous, current),
      );
    else
      setTimer((previous) =>
        previous.status === "idle" || previous.status === "finished"
          ? startTimer(createTimer(duration), current)
          : previous.status === "running"
            ? pauseTimer(previous, current)
            : startTimer(previous, current),
      );
  };
  const reset = () => {
    if (mode === "stopwatch") setStopwatch(resetStopwatch());
    else setTimer(resetTimer(duration));
    setNow(0);
  };
  return (
    <ToolShell toolId={toolId("stopwatch-timer")}>
      <SegmentedControl
        glass
        value={mode}
        aria-label={`${text(t, "stopwatch", "Stopwatch")} / ${text(t, "countdown", "Countdown")}`}
        onChange={(next) => setMode(next)}
        options={[
          { value: "stopwatch", label: text(t, "stopwatch", "Stopwatch"), icon: TimerReset },
          { value: "timer", label: text(t, "countdown", "Countdown"), icon: Clock3 },
        ]}
      />
      <Card className="overflow-hidden">
        <CardContent className="flex flex-col items-center gap-6 p-6 sm:p-10">
          {mode === "stopwatch" ? (
            <AnimatedClock
              hours={stopwatchParts.hours}
              minutes={stopwatchParts.minutes}
              seconds={stopwatchParts.seconds}
              fraction={String(stopwatchParts.centiseconds).padStart(2, "0")}
              label={formatDuration(elapsed)}
              trend={stopwatch.status === "running" ? 1 : 0}
              className="font-mono text-5xl font-semibold tracking-tight sm:text-7xl"
            />
          ) : (
            <AnimatedClock
              hours={timerParts.hours}
              minutes={timerParts.minutes}
              seconds={timerParts.seconds}
              label={formatClock(remaining)}
              trend={timer.status === "running" ? -1 : 0}
              className={`font-mono text-5xl font-semibold tracking-tight sm:text-7xl ${timer.status === "finished" ? "text-destructive" : ""}`}
            />
          )}
          {mode === "timer" ? (
            <div className="grid w-full max-w-md grid-cols-3 gap-3">
              <Field className="space-y-2" label={text(t, "hours", "Hours")}>
                <Input
                  type="number"
                  min="0"
                  inputMode="numeric"
                  value={hours}
                  onChange={(event) => useClocks.setState({ hours: event.target.value })}
                  disabled={fieldsLocked}
                />
              </Field>
              <Field className="space-y-2" label={text(t, "minutes", "Minutes")}>
                <Input
                  type="number"
                  min="0"
                  max="59"
                  inputMode="numeric"
                  value={minutes}
                  onChange={(event) => useClocks.setState({ minutes: event.target.value })}
                  disabled={fieldsLocked}
                />
              </Field>
              <Field className="space-y-2" label={text(t, "seconds", "Seconds")}>
                <Input
                  type="number"
                  min="0"
                  max="59"
                  inputMode="numeric"
                  value={seconds}
                  onChange={(event) => useClocks.setState({ seconds: event.target.value })}
                  disabled={fieldsLocked}
                />
              </Field>
            </div>
          ) : null}
          <div className="flex flex-wrap justify-center gap-2">
            {mode === "timer" && timer.status === "finished" && (
              <span role="status">{text(t, "finished", "Finished")}</span>
            )}
            <Button size="lg" disabled={mode === "timer" && !duration} onClick={() => toggle(Date.now())}>
              {running ? text(t, "pause", "Pause") : text(t, "start", "Start")}
            </Button>
            <Button size="lg" variant="outline" onClick={reset}>
              <RefreshCw /> {text(t, "reset", "Reset")}
            </Button>
          </div>
        </CardContent>
      </Card>
      {mode === "stopwatch" ? (
        <Button
          variant="outline"
          onClick={() => {
            note(formatDuration(elapsed), text(t, "saved", "Time saved to history."));
          }}
        >
          <Check /> {text(t, "recordTime", "Record time")}
        </Button>
      ) : null}
    </ToolShell>
  );
}
