"use client";

import { createContext, useContext, useEffect, useState } from "react";

/**
 * Which tab a page belongs to when its URL does not say it. A product page
 * lives at /p/<slug> for a lot and for a piece alike; the page knows the kind
 * and tells the tab bar with <NavSection value="friperie" />.
 */
export type Section = "friperie" | "pretAPorter" | "cart" | "boutique";

const Ctx = createContext<{ section: Section | null; set: (s: Section | null) => void }>({
  section: null,
  set: () => {},
});

export function NavSectionProvider({ children }: { children: React.ReactNode }) {
  const [section, set] = useState<Section | null>(null);
  return <Ctx.Provider value={{ section, set }}>{children}</Ctx.Provider>;
}

export function useNavSection(): Section | null {
  return useContext(Ctx).section;
}

/** Renders nothing; marks the current page as part of a section while it is mounted. */
export function NavSection({ value }: { value: Section }) {
  const { set } = useContext(Ctx);
  useEffect(() => {
    set(value);
    return () => set(null);
  }, [value, set]);
  return null;
}
