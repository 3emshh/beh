/**
 * The floor tile: the one signature of the shop (DESIGN.md, Components). A
 * mimosa square with the digit 2, for the second floor of the shopping centre
 * where the real shop is.
 *
 * Always next to words about the real shop ("2e étage", "Retrait en
 * boutique"), so it is decoration for a screen reader: the words carry the
 * meaning. The digit is text, not an image: if the shop moves, it is one
 * character. Never in the header, the sidebar or the app icon.
 *
 * 24 px in a row, 40 px in the shop block on the home page. Inner radius
 * follows the outer one: the 1.5 px border sits inside the box.
 */
export function FloorTile({ size = 24 }: { size?: 24 | 40 }) {
  const box = size === 40 ? "size-10 rounded-control text-xl" : "size-6 rounded-tile text-sm";
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center border-[1.5px] border-mimosa-rand bg-mimosa font-bold leading-none text-encre ${box}`}
    >
      2
    </span>
  );
}
