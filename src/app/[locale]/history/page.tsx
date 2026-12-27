"use client";

import { useMemo } from "react";
import { useTranslations, useFormatter } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import { getTool, resolveToolId } from "@/lib/tools/registry";
import { toolHref } from "@/lib/navigation/routes";
import { useHistoryStore } from "@/stores/history-store";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { PageLoader } from "@/components/shared/page-loader";
import { useHydrated } from "@/lib/react/hydrated";

export default function HistoryPage() {
  const t = useTranslations("history");
  const tt = useTranslations("tools");
  const tn = useTranslations("nav");
  const format = useFormatter();
  const entries = useHistoryStore((s) => s.entries);
  const clear = useHistoryStore((s) => s.clear);
  const enabled = useHistoryStore((s) => s.enabled);
  const setEnabled = useHistoryStore((s) => s.setEnabled);
  const hydrated = useHydrated();

  const visible = useMemo(
    () =>
      entries
        .map((e) => {
          const id = resolveToolId(String(e.toolId));
          return id ? { ...e, toolId: id } : null;
        })
        .filter(Boolean) as Array<(typeof entries)[0] & { toolId: string }>,
    [entries]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        backHref="/"
        backLabel={tn("home")}
        trailing={
          visible.length > 0 ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (confirm(t("clearConfirm"))) clear();
              }}
            >
              {t("clear")}
            </Button>
          ) : null
        }
      />

      <Card className="border-border/40">
        <CardContent className="flex items-start justify-between gap-4 p-4">
          <div>
            <p className="font-medium tracking-[-0.01em]">{t("recordingTitle")}</p>
            <p className="mt-1 type-caption text-muted-foreground">{enabled ? t("recordingOn") : t("recordingOff")}</p>
          </div>
          <Switch checked={enabled} onCheckedChange={(next) => { if (next || !useHistoryStore.getState().entries.length || confirm(t("clearConfirm"))) setEnabled(next); }} aria-label={t("recordingTitle")} />
        </CardContent>
      </Card>

      {!hydrated ? (
        <PageLoader />
      ) : visible.length === 0 ? (
        <p className="type-body text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="space-y-2">
          {visible.map((e) => {
            const tool = getTool(e.toolId);
            const name = tool ? tt(`${tool.id}.name`) : e.toolId;
            return (
              <Card key={e.id} className="border-border/40">
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-medium tracking-[-0.01em]">{name}</p>
                    <p className="type-caption text-muted-foreground">{e.summary}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {format.dateTime(new Date(e.timestamp), {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}{" "}
                      · {e.status === "success" ? t("success") : t("failed")}
                    </p>
                  </div>
                  {tool && (
                    <Button asChild variant="secondary" size="sm" className="shrink-0">
                      <Link href={toolHref(tool.id, "/history")}>{t("openTool")}</Link>
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </ul>
      )}
    </div>
  );
}
