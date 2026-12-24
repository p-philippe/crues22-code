import { fr } from "@/lib/crues/format";
import { BarChart } from "./charts";
import { rainNow } from "@/lib/crues/client";
import { rainHex, readableOn, soilHex, soilLabel } from "@/lib/crues/colors";
import { useApp } from "@/lib/crues/store";
import { clockParis, parisHourIso } from "@/lib/crues/time";

function Stat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="rounded-lg bg-surface-2 px-2.5 py-2">
      <div className="text-xs text-muted">{label}</div>
      <div className="text-xl font-semibold tabular-nums leading-tight text-fg">
        {value}
        <span className="ml-1 text-xs text-muted">{unit}</span>
      </div>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="flex h-full min-h-48 items-center justify-center px-6 text-center text-sm text-muted">
      {text}
    </div>
  );
}

export function MeteoView() {
  const meteo = useApp((s) => s.meteo);
  const meteoAt = useApp((s) => s.meteoAt);
  const meteoError = useApp((s) => s.meteoError);
  const nextAt = useApp((s) => s.nextAt);
  const now = parisHourIso();
  if (!meteo) return <Empty text="Chargement des prévisions Open-Meteo…" />;
  if (!meteo.length) {
    return (
      <Empty text={`Prévisions Open-Meteo indisponibles${meteoError ? ` : ${meteoError}` : ""}.`} />
    );
  }
  return (
    <div className="mx-auto grid w-full max-w-5xl gap-4 px-4 py-4 md:grid-cols-2">
      {meteoAt && (
        <p className="text-xs text-muted md:col-span-2">
          Prévisions Open-Meteo lues à {clockParis(new Date(meteoAt))} (Paris)
          {nextAt ? `, prochaine relecture à ${clockParis(new Date(nextAt))}` : ""}. Open-Meteo les
          renouvelle plusieurs fois par jour : d’une relecture à l’autre, elles changent rarement.
          Cumuls par jour calendaire.
        </p>
      )}
      {meteo.map((m) => {
        const n = Math.max(
          0,
          m.hourly.time.findIndex((t) => t >= now),
        );
        const r = rainNow(m, now);
        const hourly = m.hourly.time
          .map((t, i) => ({ t: t.slice(11, 16), p: m.hourly.precipitation[i] ?? 0 }))
          .slice(n, n + 24);
        const daily = m.daily.time.map((d, i) => ({
          d: new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric" })
            .format(new Date(`${d}T12:00:00`))
            .replace(".", ""),
          p: m.daily.precipitation_sum[i] ?? 0,
        }));
        return (
          <article key={m.id} className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold text-fg">{m.name}</h2>
              <span className="text-xs text-muted">{m.zone}</span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <Stat label="Actuel" value={fr(r.now, 1)} unit="mm/h" />
              <Stat label="12 h passées" value={r.h12 == null ? "n.d." : fr(r.h12, 1)} unit="mm" />
              <Stat label="24 h à venir" value={r.h24.toFixed(0)} unit="mm" />
            </div>
            <p className="mt-2 text-xs text-muted">
              {m.hourly.temperature_2m[n]?.toFixed(0) ?? "—"} °C · rafales{" "}
              {m.hourly.wind_gusts_10m[n]?.toFixed(0) ?? "—"} km/h
            </p>
            <div className="mt-4">
              <div className="mb-1 text-xs font-medium text-muted">Pluie prévue sur 24 h</div>
              <BarChart
                height={88}
                data={hourly.map((h) => ({ t: h.t, y: h.p }))}
                format={(v) => `${fr(v, 1)} mm`}
                label={`Pluie prévue sur 24 h à ${m.name}`}
              />
            </div>
            <ul className="mt-3 flex flex-wrap gap-2 text-xs text-muted">
              {daily.slice(0, 5).map((d) => {
                // Même échelle que la carte : couleur proportionnelle au cumul du jour.
                const { bg, fg } = readableOn(rainHex(d.p));
                return (
                  <li
                    key={d.d}
                    className="rounded-full border border-black/10 px-2.5 py-1 tabular-nums"
                    style={{ background: bg, color: fg }}
                  >
                    {d.d} · {d.p.toFixed(0)} mm
                  </li>
                );
              })}
            </ul>
            {/* Même cumul que le Bulletin : 3 jours calendaires, aujourd'hui compris. */}
            <p className="mt-2 text-xs text-muted">
              Sur 3 jours, aujourd’hui compris :{" "}
              <span className="font-semibold tabular-nums text-fg">
                {daily
                  .slice(0, 3)
                  .reduce((a, d) => a + d.p, 0)
                  .toFixed(0)}{" "}
                mm
              </span>
            </p>
          </article>
        );
      })}
    </div>
  );
}

function pct(v: number | null) {
  return v == null ? "n.d." : `${Math.round(v)} %`;
}

export function SolsView() {
  const sols = useApp((s) => s.sols);
  const solsError = useApp((s) => s.solsError);
  if (!sols) {
    return <Empty text="Chargement de l’humidité des sols…" />;
  }
  if (!sols.length) {
    return (
      <Empty
        text={`Humidité des sols non disponible${solsError ? ` : ${solsError}` : " (Open-Meteo n’a pas répondu)"}.`}
      />
    );
  }
  const at = sols.find((s) => s.at)?.at;
  // Une valeur par heure : les suivantes ne sont annoncées que si celles-ci sont de l'heure en cours.
  const suivantes =
    at?.slice(0, 13) === parisHourIso().slice(0, 13)
      ? `${String((Number(at.slice(11, 13)) + 1) % 24).padStart(2, "0")}:00`
      : null;
  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 py-4">
      <p className="text-sm text-muted">
        Eau dans le sol par tranche de profondeur (modèle Open-Meteo), pas la nappe profonde. Indice
        par tranche = (θ − 0,10) / (0,44 − 0,10), seuils des sols argilo-limoneux bretons (θ
        <sub>wp</sub> 0,10 · θ<sub>fc</sub> 0,28 · θ<sub>sat</sub> 0,44 m³/m³). Au-delà de 75 %, la
        pluie ruisselle. Une tranche absente reste « n.d. » : pas de valeur par défaut.
        {at
          ? ` Valeurs de ${at.slice(11, 16)} (Paris)${suivantes ? `, les suivantes peu après ${suivantes}` : ""}.`
          : ""}
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {sols.map((s) => (
          <article key={s.id} className="rounded-xl border border-border bg-surface p-4">
            <div className="text-sm text-muted">{s.zone}</div>
            <h2 className="text-lg font-semibold text-fg">{s.name}</h2>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-bold tabular-nums text-fg">
                {s.composite == null ? "n.d." : `${Math.round(s.composite)}%`}
              </span>
              <span className="text-sm text-accent">
                {s.composite == null ? "tranche manquante" : soilLabel(s.composite)}
              </span>
            </div>
            <p className="text-xs text-muted">Indice pondéré 10 / 15 / 25 / 30 / 20 %</p>
            <table className="mt-3 w-full text-xs">
              <thead>
                <tr className="text-left text-muted">
                  <th className="py-1 font-normal">Tranche</th>
                  <th className="py-1 text-right font-normal">θ m³/m³</th>
                  <th className="py-1 text-right font-normal">Indice</th>
                </tr>
              </thead>
              <tbody>
                {s.layers.map((l) => (
                  <tr key={l.key} className="border-t border-border/60">
                    <td className="py-1 text-fg">{l.label}</td>
                    <td className="py-1 text-right tabular-nums text-fg">
                      {l.theta == null ? "n.d." : fr(l.theta, 3)}
                    </td>
                    <td className="py-1 text-right">
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        {l.index != null && (
                          <span
                            className="inline-block size-2 rounded-full"
                            style={{ background: soilHex(l.index) }}
                          />
                        )}
                        {pct(l.index)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-muted">{s.rivers.join(" · ")}</p>
          </article>
        ))}
      </div>
      <p className="text-xs text-muted">
        Classes : Sec &lt; 40 · Normal 40–60 · Humide 60–75 · Très humide 75–90 · Saturé &gt; 90 %.
      </p>
    </div>
  );
}
