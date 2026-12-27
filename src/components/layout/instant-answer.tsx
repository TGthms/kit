"use client";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { getTool, type ToolDef } from "@/lib/tools/registry";
import type { instant } from "@/lib/tools/instant";

export function useInstant(query: string) {
  const locale = useLocale();
  const [match, setMatch] = useState<{ query: string; result: ReturnType<typeof instant> }>();
  useEffect(() => {
    if (!query.trim()) return;
    let live = true;
    let interval: ReturnType<typeof setInterval> | undefined;
    void import("@/lib/tools/instant")
      .then(({ instant }) => {
        if (!live) return;
        const update = () => setMatch({ query, result: instant(query, locale) });
        update();
        if (/^time in /i.test(query)) interval = setInterval(update, 15000);
      })
      .catch(() => {});
    return () => {
      live = false;
      clearInterval(interval);
    };
  }, [query, locale]);
  return match?.query === query ? match.result : undefined;
}
export function prioritize(list: ToolDef[], id?: string) {
  const tool = id && getTool(id);
  return tool ? [tool, ...list.filter((item) => item.id !== id)] : list;
}
export function InstantAnswer({ answer }: { answer: string }) {
  const t = useTranslations("common");
  return (
    <button
      type="button"
      className="flex w-full items-center justify-between gap-3 rounded-xl bg-primary/10 p-3 text-primary"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(answer);
          toast.success(t("copied"));
        } catch {
          toast.error(t("error"));
        }
      }}
    >
      <strong dir="auto">{answer}</strong>
      {t("copy")}
    </button>
  );
}
