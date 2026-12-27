"use client";
import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Star, X } from "lucide-react";

export function SavedPreset({
  name,
  value,
  valid,
  apply,
}: {
  name: string;
  value: string[];
  valid: (values: string[]) => boolean;
  apply: (values: string[]) => void;
}) {
  const t = useTranslations("common");
  const key = "kit-preset-" + name;
  const [stored, setStored] = useState<string[][]>([]);
  useEffect(() => {
    try {
      const values = JSON.parse(localStorage.getItem(key) ?? "[]");
      if (Array.isArray(values))
        queueMicrotask(() =>
          setStored(
            values
              .slice(0, 12)
              .filter(
                (row) => Array.isArray(row) && row.every((v) => typeof v === "string" && v.length <= 32),
              ),
          ),
        );
    } catch {
      /* unavailable storage */
    }
  }, [key]);
  const rows = stored.filter(valid);
  const update = (next: string[][]) => {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setStored(next);
    } catch {
      toast.error(t("error"));
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <button
        type="button"
        className="flex min-h-10 items-center gap-2 text-primary disabled:text-muted-foreground"
        disabled={
          !valid(value) ||
          rows.some((row) => JSON.stringify(row) === JSON.stringify(value)) ||
          rows.length >= 12
        }
        onClick={() => update([...rows, value])}
      >
        <Star size={16} />
        {t("savePreset")}
      </button>
      {rows.map((row, i) => (
        <div key={i} className="flex items-center rounded-full bg-secondary">
          <button type="button" className="min-h-10 ps-3" onClick={() => apply(row)}>
            {row.join(" · ")}
          </button>
          <button
            type="button"
            className="p-3"
            aria-label={t("delete") + " " + row.join(" ")}
            onClick={() => update(rows.filter((other) => other !== row))}
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
