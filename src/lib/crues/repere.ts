import type { Station } from "./types";

/**
 * « la crue de 2010 » : le dernier millésime du libellé (« Crues du 28/12/1999 et du
 * 09/02/2001 » → 2001). Sans année lisible, « une crue connue ».
 */
export function nomCrue(label: string | null | undefined) {
  const an = label?.match(/\d{4}/g)?.at(-1);
  return an ? `la crue de ${an}` : "une crue connue";
}

/** Libellé de la crue dont la hauteur est `ref`, ou null. */
function libelle(floods: Station["floods"], ref: number) {
  return floods.find((f) => Math.abs(f.height - ref) < 0.005)?.label ?? null;
}

/**
 * Hauteur face à la plus basse crue connue de la station, en mots :
 * « 46 cm sous la crue de 2010 », « 12 cm au-dessus de la crue de 2010 »,
 * « au niveau de la crue de 2010 » (au centimètre près).
 */
export function ecartCrue(h: number, st: Pick<Station, "s1" | "s2" | "s3" | "floods">) {
  const ref = st.s1 ?? st.s2 ?? st.s3;
  const crue = nomCrue(libelle(st.floods, ref));
  const cm = Math.round(h * 100) - Math.round(ref * 100);
  if (cm === 0) return `au niveau de ${crue}`;
  const n = Math.abs(cm);
  const dist = n < 100 ? `${n} cm` : `${(n / 100).toFixed(2).replace(".", ",")} m`;
  return `${dist} ${cm < 0 ? "sous" : "au-dessus de"} ${crue}`;
}

type HauteurLue = { m: number | null; auMoins: number | null; moinsDe: number | null };

/**
 * Part de la hauteur attendue par rapport au plus bas repère connu de la
 * station : s1, ou s2 (puis s3) quand la station n'a pas de s1. Le repère
 * manquant n'est jamais comblé : celui utilisé est nommé dans le texte.
 * Ex. « 40 % de la crue de 2010 », « plus de 110 % de la crue de 2010 ».
 */
export function partRepere(
  h: HauteurLue | null | undefined,
  st: Pick<Station, "s1" | "s2" | "s3" | "floods"> | null | undefined,
) {
  if (!h || !st) return null;
  const v = h.m ?? h.auMoins ?? h.moinsDe;
  const [cle, ref] =
    st.s1 != null
      ? (["s1", st.s1] as const)
      : st.s2 != null
        ? (["s2", st.s2] as const)
        : (["s3", st.s3] as const);
  if (v == null || !Number.isFinite(v) || !(ref > 0)) return null;
  const prefixe = h.m != null ? "" : h.auMoins != null ? "plus de " : "moins de ";
  const n = Math.max(0, Math.round((v / ref) * 100));
  const crue = libelle(st.floods, ref);
  return { texte: `${prefixe}${n} % ${crue ? `de ${nomCrue(crue)}` : "d’une crue connue"}`, cle, ref, crue, sansS1: st.s1 == null };
}
