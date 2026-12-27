"use client";
import { useFileBatch } from "./use-file-batch";
import { throwIfAborted } from "@/lib/jobs/abort";
import { useHandoff } from "@/lib/workspace/use-handoff";
import { useToolJob } from "./use-tool-job";
import { FileJobResult } from "./file-job-result";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { FileDropzone, type FileItem } from "@/components/shared/file-dropzone";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Field } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { extensionForMime } from "@/lib/utils";
import { resizeImage } from "@/lib/image/core";
import { ActionBar, ToolShell, useToolHistory } from "./shared";

export function ImageResize() {
  const t = useTranslations("tools.image-resize");
  const tc = useTranslations("common");
  const log = useToolHistory("image-resize");
  const [files, setFiles] = useState<FileItem[]>([]);
  const [width, setWidth] = useState(800);
  const [height, setHeight] = useState(0);
  const [lock, setLock] = useState(true);
  const job = useToolJob([files, width, height, lock]);
  const loading = job.loading;

  useHandoff("image-resize", setFiles);
  const batch = useFileBatch(
    job,
    files,
    [files, width, height, lock],
    async (f, signal) => {
      throwIfAborted(signal);
      const blob = await resizeImage(f.file, { width, height, lockAspect: lock });
      return {
        blob,
        name: f.file.name.replace(/\.\w+$/, "") + `-resized.${extensionForMime(blob.type, "png")}`,
      };
    },
    (f) => f.file.name,
    () => {
      toast.success(t("success", { count: files.length }));
      log(`${width}x${height}`, "success");
    },
  );
  const run = batch.run;
  return (
    <ToolShell
      toolId="image-resize"
      result={
        <FileJobResult
          job={job}
          original={files[batch.rows.findIndex((row) => row && "result" in row)]?.file ?? files[0]?.file}
        />
      }
    >
      <FileDropzone accept="image/*" files={files} onChange={setFiles} />
      <div className="grid grid-cols-2 gap-4">
        <Field className="space-y-2" label={tc("width")}>
          <Input
            type="number"
            min={0}
            value={width}
            onChange={(e) => setWidth(Number(e.target.value) || 0)}
          />
        </Field>
        <Field className="space-y-2" label={tc("height")}>
          <Input
            type="number"
            min={0}
            value={height}
            onChange={(e) => setHeight(Number(e.target.value) || 0)}
          />
        </Field>
        <div className="col-span-2 flex items-center gap-2">
          <Switch checked={lock} onCheckedChange={setLock} id="lock" />
          <Label htmlFor="lock">{t("lockAspect")}</Label>
        </div>
      </div>
      {batch.feedback}
      <ActionBar
        status={Math.round(job.progress) + "%"}
        onCancel={job.cancel}
        onRun={run}
        loading={loading}
        label={t("run")}
        disabled={!files.length}
      />
    </ToolShell>
  );
}
