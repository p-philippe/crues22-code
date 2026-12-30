/**
 * Marée des secteurs littoraux de la carte 3D (/relief/) : pleines et basses
 * mers d'hier à demain (UTC), en hauteur au-dessus du zéro hydrographique et
 * en m NGF. Voir `@/lib/crues/maree-ngf` pour les sources et la conversion.
 *
 * Lues par le connecteur Crues 22, les mêmes que ses réponses ; secours direct :
 * une requête par port, mise en cache une heure : 5 requêtes par heure au plus
 * sur le quota d'api-maree.fr (360 par heure), partagé avec l'accueil.
 */
import { parseExtrema, portDeduit, PORTS_DEDUITS, PORTS_MAREE, type PortMaree } from "@/lib/crues/maree-ngf";
import { duConnecteur, mareesConnecteur } from "./connecteur.server";
import { cached, fetchJson } from "./http";

export type MareeRelief = {
  ports: Record<string, PortMaree>;
  source: string;
  erreurs: string[];
};

const NOTE =
  "Pleines et basses mers : api-maree.fr (harmoniques Ifremer / PREVIMER, CC BY 4.0), hauteurs au-dessus du zéro hydrographique " +
  "converties en m NGF (IGN69) avec la cote du zéro hydrographique publiée par le Shom (Références Altimétriques Maritimes). " +
  "Marée astronomique seule : la surcote due au vent et à la pression n'est pas comprise.";

function jour(d: Date, n: number) {
  const x = new Date(d.getTime());
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}

async function loadConnecteur(): Promise<MareeRelief> {
  const m = await mareesConnecteur();
  const debut = `${jour(new Date(), -1)}T00:00:00Z`;
  const fin = `${jour(new Date(), 2)}T00:00:00Z`;
  const ports: Record<string, PortMaree> = {};
  for (const p of [...PORTS_MAREE, ...PORTS_DEDUITS]) {
    const lu = m.ports[p.id];
    if (!lu) continue;
    ports[p.id] = {
      nom: p.nom,
      zh: p.zh,
      ext: lu.extrema
        .filter((e) => e.a >= debut && e.a < fin)
        .map((e) => ({ k: e.type === "pleine_mer" ? "PM" : "BM", t: e.a, h: e.hauteur_m, ngf: e.cote_m_ngf, ...(e.coefficient != null ? { coef: e.coefficient } : {}) })),
      ...(lu.deduit_de ? { deduit: lu.deduit_de } : {}),
    };
  }
  if (!Object.values(ports).some((p) => p.ext.length)) throw new Error("connecteur : aucune marée du jour");
  return { ports, source: NOTE, erreurs: (m.erreurs ?? []).map((e) => `marée indisponible (${e})`) };
}

async function loadDirect(): Promise<MareeRelief> {
  const key = process.env.API_MAREE_KEY;
  if (!key) return { ports: {}, source: NOTE, erreurs: ["clé api-maree.fr non configurée"] };
  const now = new Date();
  const erreurs: string[] = [];
  const ports: Record<string, PortMaree> = {};
  let attribution = "";
  await Promise.all(
    PORTS_MAREE.map(async (p) => {
      const url = `https://api-maree.fr/tide-extrema?site=${p.site}&from=${jour(now, -1)}&to=${jour(now, 1)}&tz=UTC`;
      try {
        const json = await fetchJson<{ source?: { attribution?: unknown } }>(url, 15_000, { Authorization: `Bearer ${key}` });
        const ext = parseExtrema(json, p.zh);
        if (!ext.length) throw new Error("réponse sans pleine ni basse mer lisible");
        ports[p.id] = { nom: p.nom, zh: p.zh, ext };
        if (!attribution && typeof json?.source?.attribution === "string")
          attribution = json.source.attribution.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
      } catch (e) {
        erreurs.push(`marée de ${p.nom} indisponible (${(e as Error).message})`);
      }
    }),
  );
  for (const d of PORTS_DEDUITS) {
    const de = PORTS_MAREE.find((p) => p.id === d.depuis)!;
    const src = ports[d.depuis];
    if (src) ports[d.id] = { nom: d.nom, zh: d.zh, ext: portDeduit(src.ext, de, d), deduit: de.nom };
  }
  if (!Object.keys(ports).length) throw new Error(erreurs.join(" ; ") || "aucun port lu");
  return { ports, source: NOTE + (attribution ? ` Attribution : ${attribution}.` : ""), erreurs };
}

export function loadMareeRelief(): Promise<MareeRelief> {
  return cached("relief-maree", 3600_000, () => duConnecteur("marées", loadConnecteur, loadDirect), 36 * 3600_000);
}
