"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { ResultFile } from "@/components/workspace/result-files";
import type { useToolJob } from "./use-tool-job";
import { Button } from "@/components/ui/button";

type Outcome = { result: ResultFile } | { error: string };
export function useFileBatch<T>(
  job: ReturnType<typeof useToolJob>,
  inputs: T[],
  options: readonly unknown[],
  process: (
    input: T,
    signal: AbortSignal,
    progress: (ratio: number) => void,
    index: number,
  ) => Promise<ResultFile>,
  label: (input: T) => string,
  finished: () => void,
) {
  const t = useTranslations("common");
  const [previous, setPrevious] = useState(options);
  const [rows, setRows] = useState<(Outcome | undefined)[]>([]);
  if (options.some((option, i) => option !== previous[i])) {
    setPrevious(options);
    setRows([]);
  }
  const run = async (retry?: number) => {
    const ac = job.start();
    const next = retry === undefined ? [] : [...rows];
    setRows([...next]);
    try {
      for (const [index, input] of inputs.entries()) {
        if (retry !== undefined && index !== retry) continue;
        let outcome: Outcome;
        try {
          outcome = {
            result: await process(
              input,
              ac.signal,
              (ratio) =>
                job.report(ac, 100 * (retry === undefined ? (index + ratio) / inputs.length : ratio)),
              index,
            ),
          };
        } catch (error) {
          outcome = { error: error instanceof Error ? error.message : t("error") };
        }
        if (ac.signal.aborted) return;
        next[index] = outcome;
        setRows([...next]);
        job.report(ac, retry === undefined ? (100 * (index + 1)) / inputs.length : 100);
      }
      if (
        job.complete(
          ac,
          next.flatMap((row) => (row && "result" in row ? [row.result] : [])),
        ) &&
        next.length === inputs.length &&
        next.every((row) => row && "result" in row)
      )
        finished();
    } finally {
      job.stop(ac);
    }
  };
  const feedback = (
    <>
      {job.loading && inputs.length > 1 && (
        <p className="type-caption" role="status">
          {t("files")} · {rows.length} / {inputs.length}
        </p>
      )}
      {rows.map((row, index) =>
        row && "error" in row && index < inputs.length ? (
          <div role="alert" key={index} className="flex items-center justify-between gap-2 text-sm">
            <span className="break-all">
              {label(inputs[index])} · {row.error}
            </span>
            <Button size="sm" variant="outline" disabled={job.loading} onClick={() => void run(index)}>
              {t("retry")}
            </Button>
          </div>
        ) : null,
      )}
    </>
  );
  return { run: () => run(), feedback, rows };
}
