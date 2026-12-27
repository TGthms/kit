import { createElement, type ComponentProps } from "react";
import { createNavigation } from "next-intl/navigation";
import { defineRouting } from "next-intl/routing";
import { defaultLocale, pathLocales } from "./config";

export const routing = defineRouting({
  locales: [...pathLocales],
  defaultLocale,
  localePrefix: "always",
});

export const { Link: LocalizedLink, redirect, usePathname, useRouter, getPathname } =
  createNavigation(routing);

// The static export omits Next's per-segment prefetch files. Load the
// complete route payload on navigation instead of probing missing segments.
export function Link(props: ComponentProps<typeof LocalizedLink>) {
  return createElement(LocalizedLink, { prefetch: false, ...props });
}
