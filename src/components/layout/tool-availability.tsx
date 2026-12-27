"use client";
import { getTool } from "@/lib/tools/registry";
import { useFavoritesStore } from "@/stores/favorites-store";
import { useHistoryStore } from "@/stores/history-store";

import { useLocale, useTranslations } from "next-intl";
import { useEffect } from "react";
import { create } from "zustand";
import { offlineReadiness } from "@/lib/pwa/readiness";
import type { ToolId } from "@/lib/tools/registry";
const useAvailable = create<{ ids?: Set<ToolId>; currency?: boolean }>(() => ({}));
export function useOfflineAvailability() {
  const locale = useLocale();
  useEffect(() => {
    function read() {
      useAvailable.setState({ ids: undefined });
      if (!navigator.onLine) navigator.serviceWorker?.controller?.postMessage({ type: "OFFLINE_STATUS" });
    }
    function report(event: MessageEvent) {
      if (event.data?.type === "OFFLINE_STATE" && !navigator.onLine) {
        const state = event.data.state;
        useAvailable.setState({
          ids: state?.verifiedAt ? offlineReadiness(state, locale, null).usable : undefined,
          currency: state?.toolPages?.[locale]?.includes("currency-converter"),
        });
      }
    }
    navigator.serviceWorker?.addEventListener("message", report);
    window.addEventListener("offline", read);
    window.addEventListener("online", read);
    window.addEventListener("pageshow", read);
    read();
    return () => {
      navigator.serviceWorker?.removeEventListener("message", report);
      window.removeEventListener("offline", read);
      window.removeEventListener("online", read);
      window.removeEventListener("pageshow", read);
    };
  }, [locale]);
}
export function Availability({ id }: { id: ToolId }) {
  const { ids, currency } = useAvailable();
  const t = useTranslations("settings");
  if (!ids || ids.has(id)) return null;
  return (
    <span className="block text-xs text-muted-foreground">
      {t(id === "currency-converter" && currency ? "offlineRatesNote" : "offlineNotSaved")}
    </span>
  );
}
export function useShortlist() {
  const favorites = useFavoritesStore((s) => s.ids);
  const entries = useHistoryStore((s) => s.entries);
  return Array.from(new Set([...favorites, ...entries.map((e) => e.toolId)])).flatMap(
    (id) => getTool(id) ?? [],
  );
}
