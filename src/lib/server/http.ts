import { getCache, waitUntil } from "@vercel/functions";

const UA =
  "Mozilla/5.0 (compatible; Crues22/1.0; +https://crues22.vercel.app)";

export async function fetchJson<T>(
  url: string,
  timeoutMs = 12000,
  headers: Record<string, string> = {},
): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: { Accept: "application/json", "User-Agent": UA, ...headers },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

export async function fetchText(url: string, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: { "User-Agent": UA },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(t);
  }
}

/**
 * Cache « périmé pendant la revalidation », partagé entre toutes les instances
 * de la région grâce au Runtime Cache de Vercel (repli en mémoire en local).
 *
 *   - entrée fraîche (moins de `ttlMs`) : servie telle quelle ;
 *   - entrée périmée mais de moins de `maxStaleMs` : servie tout de suite, et
 *     recalculée en arrière-plan (`waitUntil`) — Hub'Eau met 10 à 30 s à
 *     répondre, aucun visiteur ne doit attendre ce recalcul ;
 *   - pas d'entrée, ou trop vieille : calcul en direct.
 *
 * Les valeurs gardent leur date propre (`fetchedAt`, dates de mesure), donc une
 * valeur resservie reste datée à l'écran. Un recalcul en échec garde l'entrée.
 * Le Runtime Cache survit aux déploiements : `SCHEMA` change avec la forme des
 * données pour ne pas relire une ancienne forme.
 */
const SCHEMA = "v1";

type CacheEntry<T> = { at: number; value: T };

const mem = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

function runtime() {
  try {
    return getCache({ namespace: `crues22-${SCHEMA}` });
  } catch {
    return null;
  }
}

async function readEntry<T>(key: string): Promise<CacheEntry<T> | null> {
  const local = mem.get(key) as CacheEntry<T> | undefined;
  const rc = runtime();
  if (!rc) return local ?? null;
  try {
    const shared = (await rc.get(key)) as CacheEntry<T> | null;
    // Le plus récent des deux : l'instance a pu recalculer avant d'écrire.
    if (shared && (!local || shared.at > local.at)) {
      mem.set(key, shared);
      return shared;
    }
  } catch {
    /* cache partagé indisponible : la mémoire locale suffit */
  }
  return local ?? null;
}

function refresh<T>(key: string, maxStaleMs: number, load: () => Promise<T>): Promise<T> {
  const pending = inflight.get(key);
  if (pending) return pending as Promise<T>;
  const p = load()
    .then(async (value) => {
      const entry = { at: Date.now(), value };
      mem.set(key, entry);
      try {
        await runtime()?.set(key, entry, { ttl: Math.ceil(maxStaleMs / 1000), name: key });
      } catch {
        /* écriture partagée en échec : la valeur est quand même servie */
      }
      return value;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

export async function cached<T>(
  key: string,
  ttlMs: number,
  load: () => Promise<T>,
  maxStaleMs = 24 * 3600_000,
  /** Au-delà, l'entrée périmée n'est plus servie d'emblée : on attend le recalcul (elle reste le repli s'il échoue). */
  serveStaleMs = maxStaleMs,
): Promise<T> {
  const hit = await readEntry<T>(key);
  const age = hit ? Date.now() - hit.at : Infinity;
  if (hit && age < ttlMs) return hit.value;
  if (hit && age >= serveStaleMs && age < maxStaleMs) {
    return refresh(key, maxStaleMs, load).catch(() => hit.value);
  }
  if (hit && age < maxStaleMs) {
    const bg = refresh(key, maxStaleMs, load).catch(() => undefined);
    try {
      waitUntil(bg);
    } catch {
      /* hors Vercel : la promesse continue d'elle-même */
    }
    return hit.value;
  }
  return refresh(key, maxStaleMs, load);
}
