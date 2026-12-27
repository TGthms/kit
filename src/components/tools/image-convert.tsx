"use client";
import { useFileBatch } from "./use-file-batch";
import { ImageComparison } from "@/components/shared/image-comparison";
import { ResultFiles } from "@/components/workspace/result-files";
import { useHandoff } from "@/lib/workspace/use-handoff";
import { throwIfAborted } from "@/lib/jobs/abort";
import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { FileDropzone, type FileItem } from "@/components/shared/file-dropzone";
import { Field } from "@/components/ui/field";
import { extensionForMime } from "@/lib/utils";
import { convertImage, type ImageMime } from "@/lib/image/core";
import { ActionBar, ToolShell, useToolHistory, useToolJob } from "./shared";

export function ImageConvert() {
  const t = useTranslations("tools.image-convert");
  const tc = useTranslations("common");
  const log = useToolHistory("image-convert");
  const [files, setFiles] = useState<FileItem[]>([]);
  const [mime, setMime] = useState<ImageMime>("image/webp");
  useHandoff("image-convert", setFiles);
  useEffect(() => {
    const format = new URLSearchParams(location.search).get("format");
    if (format === "jpeg" || format === "png" || format === "webp")
      queueMicrotask(() => setMime(("image/" + format) as ImageMime));
  }, []);
  const job = useToolJob([files, mime]);
  const loading = job.loading;
  const results = job.results;

  const batch = useFileBatch(
    job,
    files,
    [files, mime],
    async (f, signal) => {
      throwIfAborted(signal);
      const blob = await convertImage(f.file, mime);
      throwIfAborted(signal);
      return {
        requestedMime: mime,
        originalBytes: f.file.size,
        blob,
        name: f.file.name.replace(/\.\w+$/, "") + `.${extensionForMime(blob.type, "webp")}`,
      };
    },
    (f) => f.file.name,
    () => {
      toast.success(t("success", { count: files.length }));
      log(mime, "success");
    },
  );
  const run = batch.run;
  return (
    <ToolShell
      toolId="image-convert"
      result={
        <div className="space-y-4">
          {files[0] && (
            <ImageComparison
              original={files[0].file}
              result={batch.rows[0] && "result" in batch.rows[0] ? batch.rows[0].result.blob : undefined}
            />
          )}
          {job.error && (
            <p role="alert" className="text-sm text-destructive">
              {job.error}
            </p>
          )}
          <ResultFiles files={results} />
        </div>
      }
    >
      <FileDropzone
        accept="image/*"
        files={files}
        onChange={(next) => {
          job.cancel();
          setFiles(next);
        }}
      />
      <Field className="space-y-2" label={tc("format")}>
        <select
          className="h-10 w-full rounded-xl border border-input bg-background px-3 text-base"
          value={mime}
          onChange={(e) => {
            job.cancel();
            setMime(e.target.value as ImageMime);
          }}
        >
          <option value="image/jpeg">JPEG</option>
          <option value="image/png">PNG</option>
          <option value="image/webp">WEBP</option>
        </select>
      </Field>
      {batch.feedback}
      <ActionBar
        status={Math.round(job.progress) + "%"}
        onRun={run}
        loading={loading}
        label={t("run")}
        disabled={!files.length}
        onCancel={job.cancel}
      />
    </ToolShell>
  );
}
