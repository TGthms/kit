"use client";
import { useFileBatch } from "./use-file-batch";
import { useToolJob } from "./use-tool-job";
import { FileJobResult } from "./file-job-result";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { FileDropzone, type FileItem } from "@/components/shared/file-dropzone";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Field } from "@/components/ui/field";
import { useHydrated } from "@/lib/react/hydrated";
import { archiveBlob, extensionForMime } from "@/lib/utils";
import { conversionOutputs, detectConversionInput, type ConversionOutput } from "@/lib/files/conversion";
import { assertTextBudget, MAX_TEXT_LENGTH } from "@/lib/text/budget";
import { convertDocument } from "@/lib/text/document-client";
import { convertImage, type ImageMime } from "@/lib/image/core";
import { ActionBar, ToolShell, useToolHistory } from "./shared";

export function ConvertHub() {
  const t = useTranslations("tools.convert-hub");
  const tc = useTranslations("common");
  const hydrated = useHydrated();
  const log = useToolHistory("convert-hub");
  const [files, setFiles] = useState<FileItem[]>([]);
  const [text, setText] = useState("");
  const [chosenOutput, setOutput] = useState<ConversionOutput>("json");
  const [spreadsheetSafe, setSpreadsheetSafe] = useState(true);
  const job = useToolJob([files, text, chosenOutput, spreadsheetSafe]);
  const loading = job.loading;

  const detected = useMemo(() => detectConversionInput(files[0]?.file, text), [files, text]);
  const outputs = conversionOutputs(detected, files.length > 0).filter((format) =>
    files.every(({ file }) => conversionOutputs(detectConversionInput(file, ""), true).includes(format)),
  );
  const output = outputs.includes(chosenOutput) ? chosenOutput : outputs[0];

  const inputs = output === "zip" ? [undefined] : files.length ? files.map((item) => item.file) : [undefined];
  const batch = useFileBatch(
    job,
    inputs,
    [files, text, chosenOutput, spreadsheetSafe],
    async (file, signal) => {
      if (!output) throw new Error(tc("unsupported"));
      if (output === "zip")
        return {
          blob: await archiveBlob(files.map(({ file }) => ({ name: file.name, blob: file }))),
          name: "archive.zip",
        };
      const kind = detectConversionInput(file, text);
      const stem = file && inputs.length > 1 ? file.name.replace(/\.\w+$/, "") : "converted";
      if (kind === "image" && file) {
        const mime = output === "png" ? "image/png" : output === "webp" ? "image/webp" : "image/jpeg";
        const blob = await convertImage(file, mime as ImageMime);
        return { blob, name: stem + "." + extensionForMime(blob.type), requestedMime: mime };
      } else {
        if (file && file.size > MAX_TEXT_LENGTH)
          throw new RangeError("Use a document of 1 MB or less for text conversion.");
        const input = file ? await file.text() : text;
        assertTextBudget(input);
        signal.throwIfAborted();
        const converted = await convertDocument(input, kind, output, spreadsheetSafe, signal);
        const type = output === "json" ? "application/json" : output === "csv" ? "text/csv" : "text/yaml";
        return { blob: new Blob([converted], { type }), name: stem + "." + output };
      }
    },
    (file) => file?.name ?? tc("input"),
    () => {
      toast.success(t("success"));
      log(output === "zip" ? "zip" : detected + "→" + output, "success");
    },
  );
  return (
    <ToolShell toolId="convert-hub">
      <FileDropzone files={files} onChange={setFiles} />
      <Textarea
        aria-label={tc("input")}
        value={text}
        disabled={!hydrated || files.length > 0}
        onChange={(e) => setText(e.target.value)}
        placeholder="JSON / YAML / CSV…"
      />
      <p className="text-sm text-muted-foreground">
        {t("detect")}: <strong>{detected}</strong>
      </p>
      <Field className="space-y-2" label={t("chooseOutput")}>
        <select
          className="h-10 w-full rounded-xl border border-input bg-background px-3 text-base"
          disabled={!hydrated}
          value={output}
          onChange={(e) => setOutput(e.target.value as ConversionOutput)}
        >
          {outputs.map((format) => (
            <option key={format} value={format}>
              {format.toUpperCase()}
            </option>
          ))}
        </select>
      </Field>
      {output === "csv" && (
        <label className="flex items-center gap-3 text-sm">
          <Switch checked={spreadsheetSafe} onCheckedChange={setSpreadsheetSafe} />
          {tc("spreadsheetSafe")}
        </label>
      )}
      {batch.feedback}
      <ActionBar
        status={Math.round(job.progress) + "%"}
        onCancel={job.cancel}
        onRun={batch.run}
        loading={loading}
        label={t("run")}
        disabled={!hydrated || (!files.length && !text.trim())}
      />
      <FileJobResult job={job} />
    </ToolShell>
  );
}
