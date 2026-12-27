"use client";
import { useHandoff } from "@/lib/workspace/use-handoff";
import { useToolJob } from "./use-tool-job";
import { FileJobResult } from "./file-job-result";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { FileDropzone, type FileItem } from "@/components/shared/file-dropzone";
import { Field } from "@/components/ui/field";
import { Slider } from "@/components/ui/slider";
import { bytesToBlob } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import { useFileBatch } from "./use-file-batch";
import { stemmedName } from "@/lib/jobs/batch";
import { ActionBar, ToolLimits, ToolShell, useToolHistory, loadPdfjs } from "./shared";

export function PdfCompress() {
  const t = useTranslations("tools.pdf-compress");
  const tc = useTranslations("common");
  const log = useToolHistory("pdf-compress");
  const [files, setFiles] = useState<FileItem[]>([]);
  const [quality, setQuality] = useState(0.65);
  const job = useToolJob([files, quality]);

  useHandoff("pdf-compress", setFiles);
  const batch = useFileBatch(
    job,
    files,
    [files, quality],
    async (f, signal, onProgress) => {
      const { compressPdfLossy } = await loadPdfjs();
      const out = await compressPdfLossy(await f.file.arrayBuffer(), quality, 1.2, {
        signal,
        onProgress,
      }).catch((error) => {
        if (error instanceof Error && error.message === "pdfFullDocumentLimit")
          throw new Error(tc("pdfFullDocumentLimit", { count: 200 }));
        throw error;
      });
      return {
        blob: bytesToBlob(out.bytes, "application/pdf"),
        originalBytes: f.file.size,
        name: stemmedName(f.file.name, "-compressed", "pdf"),
      };
    },
    (f) => f.file.name,
    () => {
      toast.success(t("success"));
      log("n=" + files.length, "success", { quality, count: files.length });
    },
  );
  return (
    <ToolShell toolId="pdf-compress">
      <ToolLimits>
        <p>{t("note")}</p>
      </ToolLimits>
      <FileDropzone accept="application/pdf" files={files} onChange={setFiles} />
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
          min={0.3}
          max={0.95}
          step={0.05}
          onValueChange={(v) => setQuality(v[0])}
        />
      </Field>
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
