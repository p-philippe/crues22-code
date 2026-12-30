/**
 * Vigilance de l'accueil : jamais déduite des hauteurs.
 *
 *   - niveaux des tronçons et heure du bulletin : connecteur Crues 22
 *     (`get_summary`, bulletin Vigicrues officiel), repli sur le flux InfoVigiCru
 *     (niveaux seuls, heure du bulletin alors « non lue ») ;
 *   - phrase affichée : celle du bulletin local du SPC Vilaine-Côtiers Bretons
 *     (vigicrues.gouv.fr/bulletin_local/8), reprise telle quelle
 *     par le connecteur ; à défaut, un
 *     résumé des niveaux, présenté comme tel ;
 *   - APIC et Vigicrues Flash : connecteur, deux cartes séparées.
 */
import { bulletinText } from "@/lib/crues/figures";
import { parseBulletinPage } from "@/lib/crues/bulletin-page.mjs";
import type { AlertCard, Vigilance, VigiLevel } from "@/lib/crues/types";
import { bulletinConnecteur, duConnecteur } from "./connecteur.server";
import { cached, fetchText } from "./http";
import { vigiTroncons } from "./hydro.server";
import { mcpSummary, type McpResult } from "./mcp.server";

const SPC_PAGE = "https://www.vigicrues.gouv.fr/bulletin_local/8";

function level(n: unknown): VigiLevel {
  const v = Number(n);
  return v >= 0 && v <= 3 ? (v as VigiLevel) : -1;
}

function commune(c: unknown): string {
  if (typeof c === "string") return c;
  if (c && typeof c === "object") {
    const o = c as Record<string, unknown>;
    return String(o.nom ?? o.name ?? o.commune ?? o.libelle ?? o.insee ?? "");
  }
  return "";
}

/** Commune en alerte : nom, code INSEE et niveau (1 ou 2) tels que le connecteur les donne. */
function communeDetail(c: unknown) {
  const o = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
  const niveau = Number(o.niveau ?? o.level ?? 1);
  return {
    nom: commune(c),
    code: String(o.code_insee ?? o.insee ?? o.code ?? ""),
    niveau: Number.isFinite(niveau) && niveau >= 1 ? niveau : 1,
  };
}

function card(c: McpResult | null | undefined): AlertCard {
  return {
    count: typeof c?.count_22 === "number" ? c.count_22 : null,
    communes: Array.isArray(c?.communes) ? c.communes.map(commune).filter(Boolean) : [],
    detail: Array.isArray(c?.communes) ? c.communes.map(communeDetail) : [],
    echeance: typeof c?.echeance_libelle === "string" ? c.echeance_libelle : "",
    ancienne: !!c?.carte_ancienne,
  };
}

/** « 28.11.2026 à 15h55 » → ISO, heure de Paris. */
function spcDate(s: string | null | undefined): string | null {
  const m = s?.match(/(\d{2})\.(\d{2})\.(\d{4})\s+à\s+(\d{1,2})h(\d{2})/);
  if (!m) return null;
  const [, d, mo, y, h, mi] = m;
  for (const off of ["+01:00", "+02:00"]) {
    const iso = `${y}-${mo}-${d}T${h.padStart(2, "0")}:${mi}:00${off}`;
    const back = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Paris",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(new Date(iso));
    if (back === `${h.padStart(2, "0")}:${mi}`) return new Date(iso).toISOString();
  }
  return null;
}

async function spcBulletinUncached() {
  let html: string;
  try {
    html = await fetchText(SPC_PAGE, 15000);
  } catch {
    html = await fetchText(SPC_PAGE, 20000); // une seconde tentative
  }
  const page = parseBulletinPage(html);
  if (page.error) throw new Error(page.error);
  if (!/Vilaine-Côtiers Bretons/.test(html)) throw new Error("page locale inattendue");
  return page;
}

type SpcPage = Awaited<ReturnType<typeof spcBulletinUncached>>;
let lastSpc: SpcPage | null = null;

/** Bulletin publié deux fois par jour, lu par le connecteur (à défaut, page de Vigicrues) : 5 min de cache, dernier bulletin lu gardé si la page ne répond pas. */
async function spcBulletin(): Promise<SpcPage> {
  try {
    lastSpc = await cached("spc-bulletin", 300_000, () => duConnecteur("bulletin local", () => bulletinConnecteur("local"), spcBulletinUncached));
    return lastSpc;
  } catch (err) {
    if (lastSpc) return lastSpc;
    throw err;
  }
}

async function loadVigilanceUncached(): Promise<Vigilance> {
  const remarks: string[] = [];
  const [summ, spc] = await Promise.all([
    mcpSummary().catch((e: Error) => {
      remarks.push(`connecteur Crues 22 indisponible (${e.message})`);
      return null;
    }),
    spcBulletin().catch((e: Error) => {
      remarks.push(`bulletin du SPC non lu (${e.message})`);
      return null;
    }),
  ]);

  let troncons: Vigilance["troncons"] = [];
  let bulletinAt: string | null = null;
  let source = "";
  const vg = summ?.vigilance;
  if (vg && Array.isArray(vg.troncons) && vg.troncons.length) {
    troncons = vg.troncons.map((t: McpResult) => ({
      code: String(t.troncon ?? ""),
      name: String(t.libelle ?? t.troncon ?? ""),
      level: level(t.level),
    }));
    bulletinAt = typeof vg.bulletin_le === "string" ? new Date(vg.bulletin_le).toISOString() : null;
    source = "Vigicrues (connecteur Crues 22)";
  } else {
    const tr = await vigiTroncons().catch((e: Error) => {
      remarks.push(`flux InfoVigiCru non lu (${e.message})`);
      return [];
    });
    troncons = tr.map((t) => ({ code: t.code, name: t.name, level: t.level }));
    source = tr.length ? "flux InfoVigiCru (heure du bulletin non lue)" : "";
  }

  const read = troncons.filter((t) => t.level >= 0);
  const maxLevel = (read.length ? Math.max(...read.map((t) => t.level)) : -1) as VigiLevel;

  let text: string;
  if (spc?.comment) {
    text = `«\u00a0${spc.comment}\u00a0»`;
    bulletinAt ??= spcDate(spc.published);
  } else {
    // Pas la phrase du SPC : un résumé des niveaux officiels, dit comme tel.
    text = troncons.length
      ? `Niveaux des tronçons : ${bulletinText(troncons)}`
      : "Vigilance des tronçons non lue.";
  }

  return {
    bulletinAt,
    bulletinNextAt: spcDate(spc?.nextUpdate),
    source: spc?.comment ? `Bulletin du SPC Vilaine-Côtiers Bretons · ${source || "niveaux non lus"}` : source,
    text,
    maxLevel,
    troncons,
    apic: card(summ?.apic_22),
    flash: card(summ?.vigicrues_flash_22),
    lu: new Date().toISOString(),
    remarks,
  };
}

const NATIONAL_PAGE = "https://www.vigicrues.gouv.fr/bulletin_national";

export type Bulletins = {
  error: string | null;
  local: {
    territory: string;
    published: string;
    nextUpdate: string | null;
    maxLabel: string | null;
    comment: string;
    troncons: Array<{ code: string; name: string; comment: string }>;
  } | null;
  national: { published?: string; comment?: string; maxLabel?: string | null; error?: string };
};

async function nationalUncached() {
  let html: string;
  try {
    html = await fetchText(NATIONAL_PAGE, 15000);
  } catch {
    html = await fetchText(NATIONAL_PAGE, 20000); // une seconde tentative, comme pour le SPC
  }
  const page = parseBulletinPage(html);
  if (page.error) throw new Error(page.error);
  if (!/Service central Vigicrues/.test(html)) throw new Error("page nationale inattendue");
  return page;
}

let lastNational: Awaited<ReturnType<typeof nationalUncached>> | null = null;

/** Bulletins local (SPC Vilaine-Côtiers Bretons) et national, textes repris tels quels, pour le journal. */
export async function loadBulletins(): Promise<Bulletins> {
  const [local, national] = await Promise.all([
    spcBulletin().catch((e: Error) => ({ error: e.message }) as const),
    cached("national-bulletin", 300_000, () => duConnecteur("bulletin national", () => bulletinConnecteur("national"), nationalUncached))
      .then((p) => (lastNational = p))
      .catch((e: Error) => lastNational ?? ({ error: e.message } as const)),
  ]);
  const localOk = !("error" in local && local.error) && "comment" in local && !!local.comment;
  return {
    error: localOk ? null : ("error" in local && local.error) || "bulletin local non lu",
    local: localOk
      ? {
          territory: "Vilaine-Côtiers Bretons",
          published: String(local.published ?? ""),
          nextUpdate: local.nextUpdate ?? null,
          maxLabel: local.maxLabel ?? null,
          comment: String(local.comment),
          troncons: (local.troncons ?? []) as Array<{ code: string; name: string; comment: string }>,
        }
      : null,
    national:
      "error" in national && national.error
        ? { error: String(national.error) }
        : {
            published: String((national as { published?: string }).published ?? ""),
            comment: String((national as { comment?: string }).comment ?? ""),
            maxLabel: (national as { maxLabel?: string | null }).maxLabel ?? null,
          },
  };
}

/** 3 minutes de cache : bulletin publié deux fois par jour, alertes au quart d'heure. */
export function loadVigilance(): Promise<Vigilance> {
  return cached("vigilance", 180_000, loadVigilanceUncached, 3600_000);
}
