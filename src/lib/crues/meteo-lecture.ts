/**
 * Lecture de la pluie prévue par commune chez le connecteur Crues 22 (Open-Meteo,
 * sinon le secours Météo-France), commune aux onglets Météo et Sols.
 */
import { carteOpenMeteo, carteSecours, URL_PLUIE, URL_SECOURS, URL_VENT, type CarteMeteo, type CommuneMeteo } from "./meteo-carte";

export async function json<T>(url: string, ms = 20000): Promise<T> {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms) });
  if (!r.ok) {
    let detail = "";
    try {
      detail = ((await r.json()) as { erreur?: string }).erreur ?? "";
    } catch {
      /* corps illisible */
    }
    throw new Error(`${new URL(url, location.href).host} : HTTP ${r.status}${detail ? ` (${detail})` : ""}`);
  }
  return (await r.json()) as T;
}

/** Lecture Open-Meteo du connecteur ; sinon le secours Météo-France (pluie seule). */
export async function lireCarte(communes: CommuneMeteo[], avecVent = true): Promise<CarteMeteo> {
  try {
    const [p, v] = await Promise.all([
      json<never>(URL_PLUIE),
      avecVent ? json<never>(URL_VENT).catch(() => null) : Promise.resolve(null),
    ]);
    return carteOpenMeteo(p, v, communes);
  } catch (e) {
    const pourquoi = `Open-Meteo indisponible : ${e instanceof Error ? e.message : String(e)}`;
    try {
      return carteSecours(await json<never>(URL_SECOURS), communes, pourquoi);
    } catch (e2) {
      throw new Error(`${pourquoi} ; ${e2 instanceof Error ? e2.message : String(e2)}`);
    }
  }
}
