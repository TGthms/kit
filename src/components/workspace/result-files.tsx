"use client";
import { ImageComparison } from "@/components/shared/image-comparison";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import dynamic from "next/dynamic";
const UseIn = dynamic(() => import("./use-in").then((module) => module.UseIn));
import { downloadBlob, archiveBlob, formatBytes } from "@/lib/utils";
import { useTaskScope } from "@/lib/react/task-scope";
import { destinations } from "@/lib/workspace/handoff";
export type ResultFile = { blob: Blob; name: string; originalBytes?: number; requestedMime?: string };
const imageFormat = (mime: string) =>
  ({ "image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WebP" })[mime] ?? mime;
const identities = new WeakMap<Blob, number>();
let identity = 0;
export function ResultFiles({ files }: { files: ResultFile[] }) {
  const key = JSON.stringify(
    files.map((file) => {
      if (!identities.has(file.blob)) identities.set(file.blob, ++identity);
      return [identities.get(file.blob), file.name];
    }),
  );
  return <FileResultPanel key={key} files={files} />;
}
function FileResultPanel({ files }: { files: ResultFile[] }) {
  const t = useTranslations("common");
  const tw = useTranslations("workspace");
  const operation = useTaskScope();
  const [canShare, setCanShare] = useState(false);
  const [preview, setPreview] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"offline" | "failed" | null>(null);
  useEffect(() => {
    try {
      // Probe capability without materializing a second copy of large outputs.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCanShare(
        !!navigator.share &&
          !!navigator.canShare?.({
            files: files.map((item) => new File([item.blob], item.name, { type: item.blob.type })),
          }),
      );
    } catch {
      setCanShare(false);
    }
  }, [files]);
  if (!files.length) return null;
  const transferable = destinations(files.map((item) => item.blob)).length > 0;
  const download = async () => {
    if (busy) return;
    const current = operation.begin();
    setBusy(true);
    setError(null);
    try {
      if (files.length === 1) downloadBlob(files[0].blob, files[0].name);
      else {
        const archive = await archiveBlob(files);
        if (current()) downloadBlob(archive, "kit-results.zip");
      }
    } catch {
      if (current()) setError("failed");
    } finally {
      if (current()) setBusy(false);
    }
  };
  return (
    <section
      aria-label={t("result")}
      className="space-y-3 rounded-2xl border border-primary/25 bg-primary/5 p-4"
    >
      <p role="status" className="text-sm font-medium">
        {t("done")} · {files.length}
      </p>
      <ul className="max-h-56 space-y-2 overflow-y-auto">
        {files.map((item, index) => (
          <li key={index} className="min-w-0 text-sm">
            <p className="break-words font-medium">{item.name}</p>
            {files.length > 1 && item.blob.type.startsWith("image/") && (
              <button
                type="button"
                className="me-3 min-h-10 text-primary"
                aria-expanded={preview === index}
                aria-label={t("preview") + " " + item.name}
                onClick={() => setPreview(preview === index ? null : index)}
              >
                {t("preview")}
              </button>
            )}
            {files.length > 1 && (
              <button
                type="button"
                className="float-end min-h-9 px-2 text-primary"
                onClick={() => downloadBlob(item.blob, item.name)}
                aria-label={t("download") + " " + item.name}
              >
                {t("download")}
              </button>
            )}
            {item.originalBytes !== undefined && item.blob.size > item.originalBytes && (
              <span className="text-amber-800 dark:text-amber-200">
                {t("warning")} · {t("output")} &gt; {t("input")}
              </span>
            )}
            <p className="text-xs tabular-nums text-muted-foreground" dir="ltr">
              {item.originalBytes !== undefined ? `${formatBytes(item.originalBytes)} → ` : ""}
              {formatBytes(item.blob.size)}
              {item.originalBytes ? ` (${Math.round((item.blob.size / item.originalBytes - 1) * 100)}%)` : ""}
            </p>
            {preview === index && <ImageComparison original={item.blob} label={t("output")} />}
            {item.requestedMime && item.blob.type !== item.requestedMime && (
              <p className="mt-1 text-xs text-amber-800 dark:text-amber-200">
                {tw("formatFallback", {
                  requested: imageFormat(item.requestedMime),
                  actual: imageFormat(item.blob.type),
                })}
              </p>
            )}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={() => void download()} disabled={busy}>
          {busy ? t("processing") : t("download")}
        </Button>
        {canShare && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => {
              if (busy) return;
              const current = operation.begin();
              setBusy(true);
              setError(null);
              // Keep share() in the original tap's activation window (iOS).
              try {
                void navigator
                  .share({
                    files: files.map(
                      (item) =>
                        new File([item.blob], item.name, {
                          type: item.blob.type,
                        }),
                    ),
                  })
                  .catch((reason) => {
                    if (current() && !(reason instanceof DOMException && reason.name === "AbortError"))
                      setError("failed");
                  })
                  .finally(() => {
                    if (current()) setBusy(false);
                  });
              } catch {
                if (current()) {
                  setError("failed");
                  setBusy(false);
                }
              }
            }}
          >
            {t("share")}
          </Button>
        )}
      </div>
      {transferable && (
        <UseIn files={files} disabled={busy} onError={(reason) => setError(reason ?? "failed")} />
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error === "offline" ? tw("offlineDestination") : `${t("error")} · ${t("retry")}`}
        </p>
      )}
    </section>
  );
}
