"use client";
import { useHandoff } from "@/lib/workspace/use-handoff";
import { mediaMime } from "@/lib/media/ffmpeg-args";
import { useToolJob } from "./use-tool-job";
import { FileJobResult } from "./file-job-result";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { FileDropzone, type FileItem } from "@/components/shared/file-dropzone";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import { bytesToBlob } from "@/lib/utils";
import { MediaTimeline } from "@/components/shared/media-timeline";
import { trimArgs } from "@/lib/media/ffmpeg-args";
import { ActionBar, ToolShell, useToolHistory, loadFfmpeg } from "./shared";
import { clampMediaTimes } from "./video-shared";

export function AudioTrim() {
  const t = useTranslations("tools.audio-trim");
  const tc = useTranslations("common");
  const log = useToolHistory("audio-trim");
  const [files, setFiles] = useState<FileItem[]>([]);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(10);
  const [duration, setDuration] = useState(0);
  const setRange = (nextStart: number, nextEnd: number, knownDuration = duration) => {
    const range = clampMediaTimes(nextStart, nextEnd, knownDuration);
    setStart(range.start);
    setEnd(range.end);
  };
  const job = useToolJob([files, start, end]);

  useHandoff("audio-trim", setFiles);
  const run = async () => {
    const range = clampMediaTimes(start, end, duration);
    if (!files[0] || range.end <= range.start) {
      toast.error(tc("error"));
      return;
    }
    const ac = job.start();
    try {
      const data = new Uint8Array(await files[0].file.arrayBuffer());
      const ext = files[0].file.name.split(".").pop() || "mp3";
      const input = `input.${ext}`;
      const output = `trim.${ext}`;
      const { runFFmpeg } = await loadFfmpeg();
      const out = await runFFmpeg(
        input,
        data,
        output,
        trimArgs(input, output, range.start, range.end),
        (p) => job.report(ac, Math.round(p * 100)),
        ac.signal
      );
      if (!job.complete(ac, [{ blob: bytesToBlob(out, mediaMime(ext)), name: output }])) return;
      toast.success(t("success"));
      log("completed", "success");
    } catch (e) {
      if (!job.fail(ac, e)) return;
      if (e instanceof DOMException && e.name === "AbortError") {
        toast.error(tc("cancel"));
      } else {
        toast.error(e instanceof Error ? e.message : tc("error"));
        log("failed", "failed");
      }
    } finally {
      job.stop(ac);
    }
  };

  return (
    <ToolShell toolId="audio-trim">
      <FileDropzone accept="audio/*" multiple={false} files={files} onChange={setFiles} />
      <MediaTimeline
        file={files[0]?.file ?? null}
        start={start}
        end={end}
        onChange={setRange}
        onDuration={(value) => { setDuration(value); setRange(start, end, value); }}
        startLabel={tc("start")}
        endLabel={tc("end")}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field className="space-y-2" label={<>{tc("start")} (s)</>}>
          <Input
            value={start}
            onChange={(e) => setRange(Number(e.target.value) || 0, end)}
            inputMode="decimal"
          />
        </Field>
        <Field className="space-y-2" label={<>{tc("end")} (s)</>}>
          <Input
            value={end}
            onChange={(e) => setRange(start, Number(e.target.value) || 0)}
            inputMode="decimal"
          />
        </Field>
      </div>
      {job.loading && <Progress value={job.progress} />}
      <ActionBar
        onRun={run}
        loading={job.loading}
        label={t("run")}
        disabled={!files[0]}
        onCancel={job.cancel}
      />
      <FileJobResult job={job} />
    </ToolShell>
  );
}
