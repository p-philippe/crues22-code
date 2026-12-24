import type { Station } from "./types";

type HauteurLue = { m: number | null; auMoins: number | null; moinsDe: number | null };

/**
 * Part de la hauteur attendue par rapport au plus bas repère connu de la
 * station : s1, ou s2 (puis s3) quand la station n'a pas de s1. Le repère
 * manquant n'est jamais comblé : celui utilisé est nommé dans le texte.
 * Ex. « 40 % de s1 », « plus de 110 % de s1 », « moins de 5 % de s1 ».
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
  const crue = st.floods.find((f) => Math.abs(f.height - ref) < 0.005)?.label ?? null;
  return { texte: `${prefixe}${n} % de ${cle}`, cle, ref, crue, sansS1: st.s1 == null };
}
