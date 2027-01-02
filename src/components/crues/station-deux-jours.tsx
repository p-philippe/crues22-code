/**
 * Fiche d'une station : la prévision expérimentale du risque de rivière très
 * haute, demain et après-demain (connecteur Crues 22, `get_prevision`).
 */
import { STATION_BY_CODE } from "@/lib/crues/catalog";
import { partRepere } from "@/lib/crues/repere";
import { classeOf, echeanceOf, hauteurMot, usePrevision } from "./prevision-j0-commun";

export function StationDeuxJours({ code }: { code: string }) {
  const { data, error } = usePrevision();
  const s = data?.stations.find((x) => x.code === code);
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold text-fg">Demain et après-demain</h3>
      {!data ? (
        <p className="text-xs text-muted">
          {error ? `Prévision indisponible pour le moment (${error}).` : "Lecture de la prévision…"}
        </p>
      ) : !s?.disponible ? (
        <p className="text-xs text-muted">Prévision indisponible : {s?.motif ?? "raison non donnée"}.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            {(["demain", "apresDemain"] as const).map((k) => {
              const e = echeanceOf(s, k);
              const c = classeOf(e?.probabilite);
              const mot = hauteurMot(e?.hauteur?.haute);
              const part = partRepere(e?.hauteur?.haute, STATION_BY_CODE[code]);
              return (
                <div key={k} className="rounded-lg bg-surface-2 px-2.5 py-2 text-sm">
                  <p className="text-xs uppercase text-muted">
                    {k === "demain" ? "Demain" : "Après-demain"}
                  </p>
                  <p className="font-semibold text-fg">{mot ? `jusqu’à ${mot}` : "hauteur non calculée"}</p>
                  {part && <p className="text-xs text-fg">{part.texte}</p>}
                  <p className="text-xs text-muted">{c ? c.phrase : "risque non calculé"}</p>
                  {!!e?.facteurs.length && (
                    <p className="text-xs text-muted">Ce qui pèse : {e.facteurs.join(", ")}.</p>
                  )}
                </div>
              );
            })}
          </div>
          {data.releveAncien && <p className="mt-1 text-xs font-semibold text-warn">{data.releveAncien}</p>}
        </>
      )}
      <p className="mt-2 text-xs leading-snug text-muted">
        Prévision expérimentale : la prévision Vigicrues prime, et un risque faible n’est pas une
        absence de risque.{" "}
        <a className="underline" href="/notice#precision-de-la-prevision-48-h-l-etude">
          Ce qu’elle vaut
        </a>
      </p>
    </section>
  );
}
