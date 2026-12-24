/**
 * Pleines et basses mers de la carte 3D, en mètres NGF (IGN69).
 *
 * Hauteurs : api-maree.fr (`/tide-extrema`, harmoniques Ifremer / PREVIMER,
 * CC BY 4.0), comptées au-dessus du zéro hydrographique local de chaque port.
 * Conversion en NGF : cote du zéro hydrographique dans l'IGN69 publiée par le
 * Shom (Références Altimétriques Maritimes, service WFS
 * `RAM_BDD_WLD_WGS84G_WFS:ram_3857`, lu le 7 décembre 2026) :
 * cote NGF = hauteur au-dessus du zéro hydrographique + `zh`.
 *
 * Lézardrieux (estuaire du Trieux, secteur de Pontrieux) n'a pas de site
 * api-maree.fr : sa marée est déduite de celle de Paimpol par concordance des
 * marnages du Shom (niveau moyen et pleine mer de vive-eau moyenne des deux
 * ports), heure de Paimpol.
 */

export type MareePort = { id: string; site: string; nom: string; zh: number; nm: number; pmve: number };

/** Ports lus sur api-maree.fr ; `zh`, `nm`, `pmve` : RAM du Shom (m, zéro hydrographique / IGN69). */
export const PORTS_MAREE: MareePort[] = [
  { id: "paimpol", site: "paimpol", nom: "Paimpol", zh: -5.649, nm: 6.21, pmve: 10.95 },
  { id: "perros", site: "perros-guirec", nom: "Perros-Guirec", zh: -4.989, nm: 5.52, pmve: 9.35 },
  { id: "erquy", site: "erquy", nom: "Erquy", zh: -5.829, nm: 6.33, pmve: 11.4 },
  { id: "saint-cast", site: "saint-cast", nom: "Saint-Cast", zh: -6.264, nm: 6.64, pmve: 12.1 },
  { id: "legue", site: "baie-de-saint-brieuc-le-legue", nom: "Le Légué", zh: -5.946, nm: 6.46, pmve: 11.5 },
];

/** Port déduit d'un port lu, par concordance des marnages (RAM du Shom). */
export const PORTS_DEDUITS = [
  { id: "lezardrieux", nom: "Lézardrieux", depuis: "paimpol", zh: -5.469, nm: 5.9, pmve: 10.55 },
] as const;

export type Extremum = { k: "PM" | "BM"; t: string; h: number; ngf: number; coef?: number };
export type PortMaree = { nom: string; zh: number; ext: Extremum[]; deduit?: string };

const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Réponse `/tide-extrema` demandée en UTC :
 * `{ data: [{ date: "2026-12-07", extrema: [{ type: "PM", time: "01:04", height: 6.967, coef: 83 }] }] }`.
 * Une entrée illisible est ignorée ; une réponse d'une autre forme donne une liste vide.
 */
export function parseExtrema(json: unknown, zh: number): Extremum[] {
  const data = (json as { data?: unknown } | null)?.data;
  if (!Array.isArray(data)) return [];
  const out: Extremum[] = [];
  for (const d of data) {
    const o = (d ?? {}) as { date?: unknown; extrema?: unknown };
    if (typeof o.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(o.date) || !Array.isArray(o.extrema)) continue;
    for (const e of o.extrema) {
      const x = (e ?? {}) as { type?: unknown; time?: unknown; height?: unknown; coef?: unknown };
      if ((x.type !== "PM" && x.type !== "BM") || typeof x.time !== "string" || !/^\d{2}:\d{2}$/.test(x.time)) continue;
      if (typeof x.height !== "number" || !Number.isFinite(x.height) || x.height < -1 || x.height > 16) continue;
      const t = new Date(`${o.date}T${x.time}:00Z`);
      if (Number.isNaN(t.getTime())) continue;
      const ex: Extremum = { k: x.type, t: t.toISOString().replace(/\.\d{3}Z$/, "Z"), h: r2(x.height), ngf: r2(x.height + zh) };
      if (Number.isInteger(x.coef) && (x.coef as number) >= 20 && (x.coef as number) <= 120) ex.coef = x.coef as number;
      out.push(ex);
    }
  }
  return out.sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
}

/** Hauteur d'un port déduit : même écart au niveau moyen, au prorata des marnages de vive-eau moyenne. */
export function concordance(h: number, de: { nm: number; pmve: number }, vers: { nm: number; pmve: number }) {
  return vers.nm + ((h - de.nm) * (vers.pmve - vers.nm)) / (de.pmve - de.nm);
}

export function portDeduit(
  src: Extremum[],
  de: { nm: number; pmve: number },
  vers: { zh: number; nm: number; pmve: number },
): Extremum[] {
  return src.map((e) => {
    const h = concordance(e.h, de, vers);
    return { ...e, h: r2(h), ngf: r2(h + vers.zh) };
  });
}
