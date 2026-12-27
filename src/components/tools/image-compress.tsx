"use client";
import { SavedPreset } from "./saved-preset";
import { useFileBatch } from "./use-file-batch";
import { ImageComparison } from "@/components/shared/image-comparison";
import { ResultFiles } from "@/components/workspace/result-files";
import { useHandoff } from "@/lib/workspace/use-handoff";
import { throwIfAborted } from "@/lib/jobs/abort";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { FileDropzone, type FileItem } from "@/components/shared/file-dropzone";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Slider } from "@/components/ui/slider";
import { Progress } from "@/components/ui/progress";
import { extensionForMime } from "@/lib/utils";
import { compressImage, compressOutputMime } from "@/lib/image/core";
import { ActionBar, ToolShell, useToolHistory, useToolJob } from "./shared";

export function ImageCompress() {
  const t = useTranslations("tools.image-compress");
  const tc = useTranslations("common");
  const log = useToolHistory("image-compress");
  const [files, setFiles] = useState<FileItem[]>([]);
  const [quality, setQuality] = useState(0.75);
  const [edge, setEdge] = useState("1920");
  const [target, setTarget] = useState("");
  useEffect(() => {
    const value = new URLSearchParams(location.search).get("kib");
    if (value && /^[1-9]\d{0,8}$/.test(value)) queueMicrotask(() => setTarget(value));
  }, []);
  const maxW = Number(edge);
  const invalidEdge = !Number.isSafeInteger(maxW) || maxW < 1;
  const invalidTarget = target !== "" && (!Number.isSafeInteger(Number(target)) || Number(target) < 1);
  const invalid = invalidEdge || invalidTarget;
  useHandoff("image-compress", setFiles);
  const job = useToolJob([files, quality, edge, target]);
  const loading = job.loading;
  const results = job.results;
  const progress = job.progress;

  const qualityApplies =
    files.length === 0 || files.some((item) => compressOutputMime(item.file.type) !== "image/png");

  const batch = useFileBatch(
    job,
    files,
    [files, quality, edge, target],
    async (f, signal) => {
      throwIfAborted(signal);
      let blob = await compressImage(f.file, {
        quality,
        maxWidth: maxW,
        maxHeight: maxW,
        mime: compressOutputMime(f.file.type),
      });
      const limit = Number(target) * 1024;
      let size = maxW;
      for (let attempt = 0; limit && blob.size > limit && attempt < 6; attempt++) {
        throwIfAborted(signal);
        size = Math.max(1, Math.floor(size * Math.min(0.8, Math.sqrt(limit / blob.size) * 0.96)));
        blob = await compressImage(f.file, { quality, maxWidth: size, maxHeight: size });
      }
      if (limit && blob.size > limit) throw new Error(tc("output") + " > " + target + " KiB");
      const name = f.file.name.replace(/\.\w+$/, "") + `-compressed.${extensionForMime(blob.type, "jpg")}`;
      throwIfAborted(signal);
      return { name, blob, originalBytes: f.file.size, requestedMime: compressOutputMime(f.file.type) };
    },
    (f) => f.file.name,
    () => {
      toast.success(t("success", { count: files.length }));
      log(`${files.length} images`, "success", { quality, maxW });
    },
  );
  const run = batch.run;
  return (
    <ToolShell
      toolId="image-compress"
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
      <div className="grid gap-4 sm:grid-cols-2">
        {qualityApplies ? (
          <Field
            className="space-y-2"
            label={
              <>
                {tc("quality")}: {Math.round(quality * 100)}%
              </>
            }
          >
            <Slider
              aria-label={tc("quality")}
              value={[quality]}
              min={0.1}
              max={1}
              step={0.05}
              onValueChange={(v) => {
                job.cancel();
                setQuality(v[0]);
              }}
            />
          </Field>
        ) : null}
        <Field className="space-y-2" label={tc("maxWidth")}>
          <Input
            type="number"
            min={1}
            aria-invalid={invalidEdge}
            value={edge}
            onChange={(e) => {
              job.cancel();
              setEdge(e.target.value);
            }}
          />
        </Field>
        <Field label={tc("output") + " ≤ KiB"}>
          <Input
            type="number"
            min="1"
            aria-invalid={invalidTarget}
            value={target}
            placeholder="∞"
            onChange={(event) => {
              setTarget(event.target.value);
            }}
          />
        </Field>
        {invalid && <p role="alert">{tc("invalid")}</p>}
      </div>
      <SavedPreset
        name="compression"
        value={[Math.round(quality * 100) + "%", edge + "px", target ? target + "KiB" : "∞"]}
        valid={(row) =>
          row.length === 3 &&
          /^(?:[1-9]\d|100)%$/.test(row[0]) &&
          /^[1-9]\d{0,5}px$/.test(row[1]) &&
          /^(?:∞|[1-9]\d{0,8}KiB)$/.test(row[2])
        }
        apply={([q, w, size]) => {
          setQuality(parseInt(q) / 100);
          setEdge(w.slice(0, -2));
          setTarget(size === "∞" ? "" : size.slice(0, -3));
        }}
      />
      {loading && <Progress value={progress} />}
      {batch.feedback}
      <ActionBar
        status={Math.round(job.progress) + "%"}
        onRun={run}
        loading={loading}
        label={t("run")}
        disabled={invalid || !files.length}
        onCancel={job.cancel}
      />
    </ToolShell>
  );
}
