/**
 * Relevé en direct de la carte 3D (/relief/), même forme que la ligne
 * « const RELEVE=… » de la page.
 *
 *   - hauteurs : Hub'Eau temps réel, 49 dernières heures, lues par le
 *     connecteur Crues 22 (lecture directe en secours) ; tendance sur les 3 dernières heures, comme le connecteur ;
 *   - vigilance, APIC, Vigicrues Flash : synthèse du connecteur MCP Crues 22
 *     (get_summary), repli sur le flux InfoVigiCru pour la vigilance ;
 *   - prévisions : Vigicrues, lues par le connecteur (directement en secours), pour les stations de
 *     prévision du catalogue ;
 *   - marée des secteurs littoraux : api-maree.fr converti en m NGF
 *     (maree-relief.server.ts).
 *
 * Une source en échec n'empêche pas les autres : la page affiche
 * « indisponible » pour ce qui manque.
 */
import { STATION_BY_CODE, STATIONS } from "@/lib/crues/catalog";
import { tendance } from "@/lib/crues/trend";
import { duConnecteur, previsionsConnecteur, rivieresConnecteur } from "./connecteur.server";
import { cached, fetchJson } from "./http";
import { vigiTroncons } from "./hydro.server";
import { loadMareeRelief, type MareeRelief } from "./maree-relief.server";
import { mcpSummary } from "./mcp.server";

const HUBEAU = "https://hubeau.eaufrance.fr/api/v2/hydrometrie/observations_tr";
const PREVI = "https://www.vigicrues.gouv.fr/services/previsions.json/index.php";
const NIV = ["Vert", "Jaune", "Orange", "Rouge"];
const MOIS = "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(" ");
const HEURE = 3_600_000;

type Pt = { t: number; h: number };
type Prev = [string | null, number | null, number | null, number | null];

export type Releve = {
  date: string;
  heure: string;
  t: string;
  bulletin: string;
  vig: { n: number | null; lib: string; nt: number; hors_vert: string[]; source: string };
  mes: string;
  apic: { n: number | null; nf: number | null; ech: string };
  h: Record<string, [number, number, string, string, string]>;
  hist: { t0: string; h: Record<string, Array<number | null>> };
  pv?: { consulte: string; st: Record<string, { prod: string | null; c: string; p: Prev[] }> };
  mer?: MareeRelief;
  live: true;
  /** Tout ce qui manque au relevé, en clair (notice de la carte 3D, sonde). */
  remarques: string[];
  /** Stations sans mesure depuis plus de 2 h : nom court et heure de la dernière mesure. Déjà dites dans `remarques`. */
  retards: Array<{ nom: string; depuis: string | null }>;
};

const nomCourt = (code: string) =>
  (STATION_BY_CODE[code]?.name ?? code).replace(/\s*\[.*\]\s*$/, "");
/** « Oust à Hémonstoir » : le code Hub'Eau ne dit rien à qui lit la page. */
const nomStation = (code: string) => {
  const s = STATION_BY_CODE[code];
  return s ? `${s.river} à ${nomCourt(code)}` : code;
};

function paris(d: Date) {
  const p = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const g = (k: string) => p.find((x) => x.type === k)?.value ?? "00";
  return { Y: g("year"), M: g("month"), D: g("day"), h: g("hour"), m: g("minute") };
}

/** « 14h05 », précédé de « 27/11 » si ce n'est pas le jour de `now`. */
export function hm(d: Date, now: Date) {
  const a = paris(d);
  const b = paris(now);
  const jour = a.Y === b.Y && a.M === b.M && a.D === b.D ? "" : `${a.D}/${a.M} `;
  return `${jour}${a.h}h${a.m}`;
}

/** Valeur la plus proche de chaque heure ronde (à 45 min près), 49 heures. */
export function serieHoraire(pts: Pt[], t0: number) {
  const out: Array<number | null> = [];
  let j = 0;
  for (let k = 0; k < 49; k++) {
    const tk = t0 + k * HEURE;
    while (j + 1 < pts.length && Math.abs(pts[j + 1].t - tk) <= Math.abs(pts[j].t - tk)) j++;
    const p = pts[j];
    out.push(p && Math.abs(p.t - tk) <= 45 * 60_000 ? +p.h.toFixed(3) : null);
  }
  return out;
}

/** « Samedi 28 novembre à 14h00 » → « 28/11 à 14h00 ». */
export function echeance(lib: string | undefined, ancienne?: boolean) {
  let e = lib ?? "";
  const m = e.match(/(\d+)\s+(\S+)\s+à\s+(\d+h\d+)/);
  const mois = m ? MOIS.indexOf(m[2].toLowerCase()) : -1;
  if (m && mois >= 0) e = `${m[1].padStart(2, "0")}/${String(mois + 1).padStart(2, "0")} à ${m[3]}`;
  return e + (ancienne ? " (carte ancienne)" : "");
}


/**
 * 49 h de mesures des 27 stations. Une seule requête met 15 à 40 s à revenir ;
 * par paquets de 4 stations en parallèle, une dizaine de secondes. Un paquet
 * en échec ne prive que ses stations.
 */
async function hauteursDirectes(since: number, remarques: string[]) {
  const debut = new Date(since).toISOString().replace(/\.\d{3}Z$/, "");
  const codes = STATIONS.map((s) => s.code);
  const paquets: string[][] = [];
  for (let i = 0; i < codes.length; i += 4) paquets.push(codes.slice(i, i + 4));
  type Row = { code_station?: string; date_obs?: string; resultat_obs?: number | null };
  const pages = await Promise.all(
    paquets.map((p) =>
      fetchJson<{ data?: Row[] }>(
        `${HUBEAU}?code_entite=${p.join(",")}&grandeur_hydro=H&size=5000&sort=desc` +
          `&date_debut_obs=${encodeURIComponent(debut)}&fields=code_station,date_obs,resultat_obs`,
        25_000,
      ).catch((e: Error) => {
        remarques.push(`Hub'Eau sans réponse pour ${p.map(nomStation).join(", ")} (${e.message})`);
        return null;
      }),
    ),
  );
  if (pages.every((p) => p == null)) throw new Error("aucune réponse");
  const par = new Map<string, Pt[]>();
  for (const r of pages.flatMap((p) => p?.data ?? [])) {
    if (!r.code_station || !r.date_obs || r.resultat_obs == null) continue;
    const t = Date.parse(r.date_obs);
    if (!Number.isFinite(t)) continue;
    const l = par.get(r.code_station) ?? [];
    l.push({ t, h: r.resultat_obs / 1000 });
    par.set(r.code_station, l);
  }
  for (const l of par.values()) l.sort((a, b) => a.t - b.t);
  return par;
}

async function hauteursConnecteur(since: number, remarques: string[]) {
  const r = await rivieresConnecteur();
  if (r.non_lues?.length) remarques.push(`Hub'Eau sans réponse pour ${r.non_lues.map(nomStation).join(", ")}`);
  return new Map<string, Pt[]>(
    Object.entries(r.hauteurs).map(([c, pts]) => [c, pts.map(([t, mm]) => ({ t: t * 1000, h: mm / 1000 })).filter((p) => p.t >= since)]),
  );
}

const hauteurs = (since: number, remarques: string[]) =>
  duConnecteur("rivières", () => hauteursConnecteur(since, remarques), () => hauteursDirectes(since, remarques));

type PrevisionStation = { prod: string | null; c: string; p: Prev[] };

async function previsionsDuConnecteur(): Promise<(code: string) => Promise<PrevisionStation>> {
  const { stations } = await previsionsConnecteur();
  return async (code) => {
    const s = stations[code];
    if (!s || s.statut === "indisponible") throw new Error(s?.erreur ?? "prévision non lue");
    return { prod: s.produite_le ?? null, c: s.commentaire ?? "", p: (s.points ?? []).map(([t, basse, moy, haute]) => [t, moy, basse, haute]) };
  };
}

async function prevision(code: string): Promise<PrevisionStation> {
  const raw = await fetchJson<{ Simul?: Record<string, any> }>(
    `${PREVI}?CdStationHydro=${code}&GrdSerie=H&FormatSortie=simple`,
    12_000,
  );
  const s = raw.Simul ?? {};
  const p: Prev[] = [];
  for (const x of (s.Prevs ?? []) as Array<Record<string, unknown>>) {
    const k = Object.fromEntries(Object.entries(x).map(([a, v]) => [a.toLowerCase(), v]));
    const g = (...mots: string[]) => {
      const e = Object.entries(k).find(([a]) => mots.every((m) => a.includes(m)));
      return e ? e[1] : null;
    };
    const num = (v: unknown) => (typeof v === "number" ? v : v == null || v === "" ? null : Number(v));
    p.push([g("dt") as string | null, num(g("moy")), num(g("min")), num(g("max"))]);
  }
  if (p.some((r) => r.slice(1).some((v) => v != null && Math.abs(v as number) > 15))) {
    throw new Error("valeurs hors échelle");
  }
  return { prod: typeof s.DtProdSimul === "string" ? s.DtProdSimul : null, c: s.CommentSimul || "", p };
}

async function loadReleveUncached(): Promise<Releve> {
  const now = new Date();
  const remarques: string[] = [];
  const retards: Releve["retards"] = [];
  const t0 = Math.floor(now.getTime() / HEURE) * HEURE - 48 * HEURE;
  const prevues = STATIONS.filter((s) => s.predicted).map((s) => s.code);

  const [summ, obs, pvs, mer] = await Promise.all([
    mcpSummary().catch((e: Error) => {
      remarques.push(`synthèse du connecteur indisponible (${e.message})`);
      return null;
    }),
    hauteurs(t0 - HEURE, remarques).catch((e: Error) => {
      remarques.push(`Hub'Eau indisponible (${e.message})`);
      return null;
    }),
    duConnecteur("prévisions Vigicrues", previsionsDuConnecteur, async () => prevision).then((lire) => Promise.all(
      prevues.map((c) =>
        lire(c)
          .then((v) => [c, v] as const)
          .catch((e: Error) => {
            remarques.push(`prévision Vigicrues non lue pour ${nomStation(c)} (${e.message})`);
            return null;
          }),
      ),
    )),
    loadMareeRelief().catch((e: Error) => {
      remarques.push(`marée indisponible (${e.message})`);
      return null;
    }),
  ]);
  if (mer) for (const e of mer.erreurs) remarques.push(e);
  if (!obs) throw new Error("mesures Hub'Eau indisponibles");

  // Vigilance : bulletin officiel via le connecteur, sinon flux InfoVigiCru.
  let vig: Releve["vig"] = { n: null, lib: "Indisponible", nt: 0, hors_vert: [], source: "" };
  let bulletin = "indisponible";
  const vg = summ?.vigilance;
  if (vg?.statut === "officiel" && vg.niveau_max) {
    const tr = (vg.troncons ?? []) as Array<{ libelle: string; level: number }>;
    vig = {
      n: vg.niveau_max.level,
      lib: NIV[vg.niveau_max.level] ?? "Indisponible",
      nt: tr.length,
      hors_vert: tr.filter((t) => t.level > 0).map((t) => `${t.libelle} : ${NIV[t.level].toLowerCase()}`),
      source: "bulletin Vigicrues",
    };
    if (vg.bulletin_le) bulletin = hm(new Date(vg.bulletin_le), now);
  } else {
    const tr = await vigiTroncons().catch(() => []);
    const lus = tr.filter((t) => t.level >= 0);
    if (lus.length) {
      const n = Math.max(...lus.map((t) => t.level));
      vig = {
        n,
        lib: NIV[n],
        nt: lus.length,
        hors_vert: lus.filter((t) => t.level > 0).map((t) => `${t.name} : ${NIV[t.level].toLowerCase()}`),
        source: "flux InfoVigiCru",
      };
      bulletin = "flux InfoVigiCru";
    }
  }

  const carte = (c: any) => ({ n: typeof c?.count_22 === "number" ? c.count_22 : null, ech: echeance(c?.echeance_libelle, c?.carte_ancienne) });
  const a = carte(summ?.apic_22);
  const f = carte(summ?.vigicrues_flash_22);

  const h: Releve["h"] = {};
  const hist: Releve["hist"]["h"] = {};
  const dates: number[] = [];
  // Station muette depuis 49 h : sa dernière mesure connue, datée, pour ne pas
  // laisser la page afficher une valeur figée sans date.
  const muettes = STATIONS.filter((s) => !obs.get(s.code)?.length);
  await Promise.all(
    muettes.map(async (st) => {
      const d = await fetchJson<{ data?: Array<{ date_obs?: string; resultat_obs?: number | null }> }>(
        `${HUBEAU}?code_entite=${st.code}&grandeur_hydro=H&size=1&sort=desc&fields=date_obs,resultat_obs`,
        12_000,
      ).catch(() => null);
      const r = d?.data?.[0];
      const depuis = r?.date_obs && r.resultat_obs != null ? hm(new Date(r.date_obs), now) : null;
      retards.push({ nom: nomCourt(st.code), depuis });
      remarques.push(
        `${nomStation(st.code)} : aucune mesure dans ce relevé` +
          (depuis ? ` (dernière : ${depuis})` : ""),
      );
      if (r?.date_obs && r.resultat_obs != null) {
        const when = new Date(r.date_obs);
        h[st.code] = [+(r.resultat_obs / 1000).toFixed(3), 0, "dernière mesure ancienne", hm(when, now), when.toISOString().replace(/\.\d{3}Z$/, "Z")];
        hist[st.code] = Array(49).fill(null);
      }
    }),
  );
  for (const st of STATIONS) {
    const pts = obs.get(st.code) ?? [];
    if (!pts.length) continue;
    const last = pts[pts.length - 1];
    const tr = tendance(pts);
    const when = new Date(last.t);
    h[st.code] = [+last.h.toFixed(3), tr.cmh, tr.label, hm(when, now), when.toISOString().replace(/\.\d{3}Z$/, "Z")];
    hist[st.code] = serieHoraire(pts, t0);
    if (now.getTime() - last.t > 2 * HEURE) {
      retards.push({ nom: nomCourt(st.code), depuis: hm(when, now) });
      remarques.push(
        `${nomStation(st.code)} : pas de nouvelle mesure depuis ${hm(when, now)}, hauteur affichée de cette heure-là`,
      );
    } else dates.push(last.t);
  }
  const p = (d: number) => paris(new Date(d));
  const mes = dates.length
    ? `entre ${p(Math.min(...dates)).h}h${p(Math.min(...dates)).m} et ${p(Math.max(...dates)).h}h${p(Math.max(...dates)).m}`
    : "non datées";

  const st: NonNullable<Releve["pv"]>["st"] = {};
  for (const r of pvs) if (r) st[r[0]] = r[1];
  const n = paris(now);

  return {
    date: `${n.D}/${n.M}/${n.Y}`,
    heure: `${n.h}h${n.m}`,
    t: now.toISOString().replace(/\.\d{3}Z$/, "Z"),
    bulletin,
    vig,
    mes,
    apic: { n: a.n, nf: f.n, ech: a.ech || f.ech },
    h,
    hist: { t0: new Date(t0).toISOString().replace(/\.\d{3}Z$/, "Z"), h: hist },
    ...(Object.keys(st).length ? { pv: { consulte: `${n.D}/${n.M}/${n.Y} à ${n.h}h${n.m}`, st } } : {}),
    ...(mer ? { mer } : {}),
    live: true,
    remarques,
    retards,
  };
}

/** Deux minutes de cache : Hub'Eau met une quinzaine de secondes à répondre. */
export function loadReleve(): Promise<Releve> {
  return cached("relief", 120_000, loadReleveUncached);
}
