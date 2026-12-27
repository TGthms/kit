"use client";
import { Availability } from "@/components/layout/tool-availability";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import { getTool } from "@/lib/tools/registry";
import { toolHref } from "@/lib/navigation/routes";
import { useFavoritesStore } from "@/stores/favorites-store";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageLoader } from "@/components/shared/page-loader";
import { useHydrated } from "@/lib/react/hydrated";

export default function FavoritesPage() {
  const t = useTranslations("favorites");
  const tt = useTranslations("tools");
  const tn = useTranslations("nav");
  const ids = useFavoritesStore((s) => s.ids);
  const hydrated = useHydrated();

  const list = ids.flatMap((id) => getTool(id) ?? []);
  const move = useFavoritesStore((s) => s.move);
  const toggle = useFavoritesStore((s) => s.toggle);
  const drag = useRef<string | null>(null);
  const tc = useTranslations("common");

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} subtitle={t("subtitle")} backHref="/" backLabel={tn("home")} />

      {!hydrated ? (
        <PageLoader />
      ) : list.length === 0 ? (
        <p className="type-body text-muted-foreground">{t("empty")}</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((tool, index) => {
            const Icon = tool.icon;
            return (
              <div
                key={tool.id}
                draggable
                onDragStart={() => {
                  drag.current = tool.id;
                }}
                onDragEnd={() => {
                  drag.current = null;
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (drag.current) move(drag.current, index);
                }}
                className="flex flex-col"
              >
                <Link className="flex-1" href={toolHref(tool.id, "/favorites")} data-pressable>
                  <Card className="h-full border-border/40 pressable-soft transition-shadow hover:surface-float-lg">
                    <CardHeader className="space-y-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Icon className="h-5 w-5" />
                      </span>
                      <CardTitle className="text-base tracking-[-0.01em]">{tt(`${tool.id}.name`)}</CardTitle>
                      <Availability id={tool.id} />
                      <CardDescription>{tt(`${tool.id}.description`)}</CardDescription>
                    </CardHeader>
                  </Card>
                </Link>
                <div className="flex gap-2 text-sm text-primary">
                  {(["moveEarlier", "moveLater", "remove"] as const).map((key, i) => (
                    <button
                      key={key}
                      className="min-h-11 flex-1 disabled:opacity-40"
                      aria-label={tc(key) + " " + tt(tool.id + ".name")}
                      disabled={i === 0 ? index === 0 : i === 1 && index === list.length - 1}
                      onClick={() => (i === 2 ? toggle(tool.id) : move(tool.id, index + (i === 0 ? -1 : 1)))}
                    >
                      {["↑", "↓", tc("remove")][i]}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
