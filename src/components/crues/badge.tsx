import { twMerge } from "tailwind-merge";
import { vigiBadgeClass, VIGI_DETAIL, VIGI_LABEL } from "@/lib/crues/colors";
import type { VigiLevel } from "@/lib/crues/types";

/** Niveau de vigilance : pastille texte, ou point coloré (`compact`). */
export function LevelBadge({ level, compact }: { level: VigiLevel; compact?: boolean }) {
  if (compact) {
    return (
      <span
        role="img"
        aria-label={VIGI_DETAIL[level]}
        title={VIGI_DETAIL[level]}
        className={twMerge("inline-block size-2.5 shrink-0 rounded-full", vigiBadgeClass(level))}
      />
    );
  }
  return (
    <span
      className={twMerge(
        "inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold",
        vigiBadgeClass(level),
      )}
    >
      {VIGI_LABEL[level] === "N/A" ? "Non lu" : VIGI_LABEL[level]}
    </span>
  );
}
