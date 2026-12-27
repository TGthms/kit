"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
function Preview({ blob, label }: { blob: Blob; label: string }) {
  const [dimensions, setDimensions] = useState("");
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const image = ref.current;
    if (!image || typeof URL.createObjectURL !== "function") return;
    const url = URL.createObjectURL(blob);
    image.src = url;
    return () => {
      image.removeAttribute("src");
      URL.revokeObjectURL(url);
    };
  }, [blob]);
  return (
    <figure className="min-w-0 space-y-2">
      <figcaption className="text-xs font-medium text-muted-foreground">
        {label} · {dimensions}
      </figcaption>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        onLoad={({ currentTarget }) =>
          setDimensions(currentTarget.naturalWidth + " × " + currentTarget.naturalHeight)
        }
        ref={ref}
        alt={label}
        className="h-52 w-full rounded-xl border border-border/50 bg-secondary/30 object-contain sm:h-72"
      />
    </figure>
  );
}
export function ImageComparison({
  original,
  result,
  label,
}: {
  original: Blob;
  result?: Blob;
  label?: string;
}) {
  const t = useTranslations("common");
  return (
    <div className={result ? "grid grid-cols-2 gap-3" : "grid gap-3"}>
      <Preview blob={original} label={label ?? t("input")} />
      {result && <Preview blob={result} label={t("output")} />}
    </div>
  );
}
