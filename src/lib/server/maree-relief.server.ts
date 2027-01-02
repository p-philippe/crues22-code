/**
 * Marée des secteurs littoraux de la carte 3D (/relief/) : pleines et basses
 * mers d'hier à demain (UTC), en hauteur au-dessus du zéro hydrographique et
 * en m NGF. Voir `@/lib/crues/maree-ngf` pour les sources et la conversion.
 *
 * Lues par le connecteur Crues 22, les mêmes que ses réponses. Son secours
 * (modèle recalé) ne couvre que Perros-Guirec.
 */
import { PORTS_DEDUITS, PORTS_MAREE, type PortMaree } from "@/lib/crues/maree-ngf";
import { mareesConnecteur } from "./connecteur.server";
import { cached } from "./http";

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
  const modele = m.source !== "api-maree.fr";
  return {
    ports,
    source: modele
      ? "api-maree.fr ne répond pas : Perros-Guirec seul, par le modèle Open-Meteo Marine recalé sur l’annuaire du Shom. Marée astronomique seule."
      : NOTE,
    erreurs: [
      ...(m.erreurs ?? []).map((e) => `marée indisponible (${e})`),
      ...(modele ? ["marée : api-maree.fr ne répond pas, seul Perros-Guirec est donné (modèle recalé)"] : []),
    ],
  };
}

export function loadMareeRelief(): Promise<MareeRelief> {
  return cached("relief-maree", 3600_000, loadConnecteur, 36 * 3600_000);
}
