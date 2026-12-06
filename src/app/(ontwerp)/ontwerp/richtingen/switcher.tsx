"use client";

import { useEffect, useState } from "react";

type Option = { id: string; label: string };

/**
 * The choice switch of a design round (docs/belvi-designdraaiboek.md, section 2):
 * keys 1 to 3 show one direction full width, 0 shows them side by side.
 * The choice is mirrored on <main data-focus> so plain CSS does the layout.
 */
export function Switcher({ options }: { options: Option[] }) {
  const [focus, setFocus] = useState("0");

  useEffect(() => {
    const main = document.getElementById("richtingen");
    if (main) main.dataset.focus = focus;
  }, [focus]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (event.key === "0" || options.some((o) => o.id === event.key)) {
        setFocus(event.key);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [options]);

  const all: Option[] = [{ id: "0", label: "Naast elkaar" }, ...options];

  return (
    <div role="group" aria-label="Weergave" className="switch">
      {all.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={focus === o.id}
          onClick={() => setFocus(o.id)}
        >
          <kbd>{o.id}</kbd>
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  );
}
