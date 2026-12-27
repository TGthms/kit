"use client";
import { useHandoff } from "@/lib/workspace/use-handoff";
import { mediaMime } from "@/lib/media/ffmpeg-args";
import { useToolJob } from "./use-tool-job";
import { FileJobResult } from "./file-job-result";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { FileDropzone, type FileItem } from "@/components/shared/file-dropzone";
import { Field } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import { bytesToBlob } from "@/lib/utils";
import {
  AUDIO_FORMATS,
  audioConvertArgs,
  audioNormalizeArgs,
  audioSilenceSkipArgs,
} from "@/lib/media/ffmpeg-args";
import { useFileBatch } from "./use-file-batch";
import { stemmedName } from "@/lib/jobs/batch";
import { ActionBar, ToolLimits, ToolShell, useToolHistory, loadFfmpeg } from "./shared";

const selectClass =
  "flex h-10 w-full rounded-xl border border-input bg-background px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function AudioConvert() {
  const t = useTranslations("tools.audio-convert");
  const tc = useTranslations("common");
  const log = useToolHistory("audio-convert");
  const [files, setFiles] = useState<FileItem[]>([]);
  const [format, setFormat] = useState("mp3");
  const [operation, setOperation] = useState<"convert" | "normalize" | "silence">("convert");
  const job = useToolJob([files, format, operation]);

  useHandoff("audio-convert", setFiles);
  const batch = useFileBatch(
    job,
    files,
    [files, format, operation],
    async (f, signal, report, index) => {
      const { runFFmpeg } = await loadFfmpeg();
      const data = new Uint8Array(await f.file.arrayBuffer());
      const ext = f.file.name.split(".").pop() || "bin";
      const input = `input-${index}.${ext}`;
      const output = `output-${index}.${format}`;
      const args =
        operation === "normalize"
          ? audioNormalizeArgs(input, output)
          : operation === "silence"
            ? audioSilenceSkipArgs(input, output)
            : audioConvertArgs(input, output, format);
      const out = await runFFmpeg(input, data, output, args, report, signal);
      return {
        blob: bytesToBlob(out, mediaMime(format)),
        name: stemmedName(f.file.name, "-converted", format),
      };
    },
    (f) => f.file.name,
    () => {
      toast.success(t("success"));
      log(`${format} n=${files.length}`, "success");
    },
  );
  return (
    <ToolShell toolId="audio-convert">
      <ToolLimits>
        <p>{t("note")}</p>
      </ToolLimits>
      <Field className="space-y-2" label={t("operation")}>
        <select
          className={selectClass}
          value={operation}
          onChange={(e) => setOperation(e.target.value as typeof operation)}
        >
          <option value="convert">{t("convert")}</option>
          <option value="normalize">{t("normalize")}</option>
          <option value="silence">{t("skipSilence")}</option>
        </select>
      </Field>
      <Field className="space-y-2" label={tc("format")}>
        <select
          className={selectClass}
          value={format}
          onChange={(e) => setFormat(e.target.value)}
          disabled={operation !== "convert"}
        >
          {AUDIO_FORMATS.map((f) => (
            <option key={f} value={f}>
              {f.toUpperCase()}
            </option>
          ))}
        </select>
      </Field>
      <FileDropzone accept="audio/*" files={files} onChange={setFiles} />
      {job.loading && <Progress value={job.progress} />}
      {batch.feedback}
      <ActionBar
        onRun={batch.run}
        loading={job.loading}
        label={t("run")}
        disabled={!files.length}
        onCancel={job.cancel}
      />
      <FileJobResult job={job} />
    </ToolShell>
  );
}
