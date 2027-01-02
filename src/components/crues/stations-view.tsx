import { useMemo } from "react";
import { STATIONS } from "@/lib/crues/catalog";
import { firstRef, formatAge, isFresh, isShown, obsAgeMs, stationLevel } from "@/lib/crues/client";
import { fmtCmH, fmtGap, fmtM, fr, TREND_ARROW } from "@/lib/crues/format";
import { clockParis } from "@/lib/crues/time";
import { nomCrue } from "@/lib/crues/repere";
import { useApp } from "@/lib/crues/store";
import { LevelBadge } from "./badge";

/**
 * Les 27 stations en un tableau, triées par écart au premier repère de crue :
 * la plus proche de sa crue de référence en tête, les stations sans mesure
 * récente à la fin. Un clic ouvre la fiche.
 */
export function StationsView() {
  const snapshot = useApp((s) => s.snapshot);
  const vigilance = useApp((s) => s.vigilance);
  const selected = useApp((s) => s.selected);
  const setSelected = useApp((s) => s.setSelected);
  const error = useApp((s) => s.error);
  const loading = useApp((s) => s.loading);
  const refresh = useApp((s) => s.refresh);
  const nextAt = useApp((s) => s.nextAt);

  const rows = useMemo(() => {
    const now = Date.now();
    return STATIONS.map((st) => {
      const o = snapshot?.observations[st.code];
      const fresh = isFresh(o, now);
      const shown = isShown(o, now);
      const ref = firstRef(st);
      return {
        st,
        o,
        fresh,
        shown,
        age: obsAgeMs(o?.date, now),
        ref,
        gap: shown && o?.heightM != null ? o.heightM - ref : null,
        level: stationLevel(st, snapshot, vigilance),
      };
    }).sort((a, b) => {
      if (a.gap == null && b.gap == null) return a.st.name.localeCompare(b.st.name, "fr");
      if (a.gap == null) return 1;
      if (b.gap == null) return -1;
      return b.gap - a.gap;
    });
  }, [snapshot, vigilance]);

  if (!snapshot) {
    // Lecture en échec et aucune valeur gardée dans le navigateur : le dire, plutôt
    // qu'un « Lecture… » sans fin, et proposer de relire.
    if (error && !loading) {
      return (
        <div
          role="alert"
          className="flex h-full min-h-48 flex-col items-center justify-center gap-3 px-6 text-center text-sm text-muted"
        >
          <p>
            <strong className="text-fg">Hauteurs Hub’Eau non lues.</strong> Aucune hauteur à
            afficher pour le moment ; la page réessaie d’elle-même.
          </p>
          <button
            type="button"
            onClick={() => void refresh()}
            className="rounded-md border border-border px-3 py-1.5 font-medium text-fg hover:bg-surface-2"
          >
            Réessayer
          </button>
        </div>
      );
    }
    return (
      <div className="flex h-full min-h-48 items-center justify-center px-6 text-center text-sm text-muted">
        Lecture des hauteurs Hub’Eau…
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-2 py-3 sm:px-4">
      <p className="px-2 pb-3 text-sm text-muted">
        Stations classées de la plus proche à la plus éloignée de sa plus basse crue connue (une
        hauteur du passé, pas un seuil de vigilance). Tendance sur 3 h.
        {nextAt ? ` Prochaine relecture à ${clockParis(new Date(nextAt))} ; ` : " "}
        chaque station transmet ses mesures à son rythme, sans heure fixe.
      </p>
      <div className="overflow-hidden rounded-xl border border-border bg-surface">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-2 text-left text-xs text-muted">
              <th className="px-3 py-2.5 font-semibold">Station</th>
              <th className="px-2 py-2 text-right font-medium">Hauteur</th>
              <th className="hidden px-2 py-2 text-right font-medium sm:table-cell">Tendance</th>
              <th className="whitespace-nowrap px-2 py-2 text-right font-medium">
                Écart<span className="hidden sm:inline"> à la crue</span>
              </th>
              <th className="hidden px-2 py-2 text-right font-medium md:table-cell">Relevé</th>
              <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">Vigilance</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ st, o, fresh, shown, age, ref, gap, level }) => (
              <tr
                key={st.code}
                tabIndex={0}
                role="button"
                aria-label={`Ouvrir la fiche ${st.name}`}
                onClick={() => setSelected(st.code)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelected(st.code);
                  }
                }}
                className={`cursor-pointer border-b border-border/60 outline-none transition-colors last:border-0 hover:bg-surface-2 focus-visible:bg-surface-2 ${
                  selected === st.code ? "bg-surface-2" : ""
                }`}
              >
                <td className="px-3 py-2">
                  <div className="flex items-center gap-1.5 font-medium text-fg">
                    {/* Sur mobile, la vigilance tient dans un point devant le nom. */}
                    <span className="sm:hidden">
                      {st.troncon ? (
                        <LevelBadge level={level} compact />
                      ) : (
                        <span
                          role="img"
                          aria-label="Sans niveau de vigilance"
                          className="inline-block size-2.5 rounded-full border-2 border-navy bg-[#8a97a3]"
                        />
                      )}
                    </span>
                    {st.name}
                  </div>
                  <div className="text-xs text-muted">{st.river}</div>
                </td>
                <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-fg">
                  {shown ? (
                    fmtM(o?.heightM)
                  ) : (
                    <span className="text-muted">n.d.</span>
                  )}
                  {shown && !fresh && o?.date && (
                    <div className="whitespace-nowrap font-sans text-xs text-warn">
                      à {clockParis(new Date(o.date))}
                    </div>
                  )}
                  <div className="whitespace-nowrap font-sans text-xs text-muted sm:hidden">
                    {shown && o?.trendLabel ? `${TREND_ARROW[o.trendLabel]} ${fmtCmH(o.trendCmH)}` : ""}
                  </div>
                </td>
                <td
                  className={`hidden px-2 py-2 text-right tabular-nums sm:table-cell ${
                    shown && o?.trendLabel === "hausse" ? "text-warn" : "text-fg"
                  }`}
                >
                  {shown && o?.trendLabel ? `${TREND_ARROW[o.trendLabel]} ${fmtCmH(o.trendCmH)}` : "—"}
                </td>
                <td className="px-2 py-2 text-right">
                  {gap == null ? (
                    <span className="text-xs text-muted">
                      {age == null ? "aucune mesure" : `muette depuis ${formatAge(age)}`}
                    </span>
                  ) : (
                    <>
                      <span
                        className={`whitespace-nowrap tabular-nums ${
                          gap >= 0 ? "font-semibold text-alert" : gap > -0.2 ? "text-warn" : "text-fg"
                        }`}
                      >
                        {fmtGap(gap)}
                      </span>
                      <div className="whitespace-nowrap text-xs text-muted">
                        {nomCrue(st.floods.find((f) => Math.abs(f.height - ref) < 0.005)?.label).replace(
                          "la ",
                          "",
                        )}{" "}
                        : {fr(ref)} m
                      </div>
                    </>
                  )}
                </td>
                <td
                  className={`hidden px-2 py-2 text-right text-xs md:table-cell ${
                    shown && !fresh ? "font-medium text-warn" : "text-muted"
                  }`}
                >
                  {age == null ? "—" : `il y a ${formatAge(age)}`}
                </td>
                <td className="hidden whitespace-nowrap px-3 py-2 text-right sm:table-cell">
                  {st.troncon ? (
                    <LevelBadge level={level} />
                  ) : (
                    <span className="text-xs text-muted">sans vigilance</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
