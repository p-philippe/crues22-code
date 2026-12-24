/**
 * Règles de la sonde du site (scripts/sonde.mjs) : fonctions pures, testées
 * dans sonde.test.mjs. Chaque vérification rend des contrôles
 * { nom, statut, detail } :
 *
 *   - « erreur » : le site est en panne, ou il risque de rassurer à tort
 *     (vigilance plus basse que Vigicrues, relevé figé depuis des heures…).
 *     Ouvre un ticket ;
 *   - « avertissement » : une source amont est lente ou absente, et le site
 *     l'affiche comme telle (mesure datée, « non lu »). Noté dans le rapport,
 *     sans ticket ;
 *   - « ok ».
 */

const HEURE = 3_600_000;
const NIVEAUX = ["vert", "jaune", "orange", "rouge"];

export const ok = (nom, detail = "") => ({ nom, statut: "ok", detail });
export const avert = (nom, detail) => ({ nom, statut: "avertissement", detail });
export const erreur = (nom, detail) => ({ nom, statut: "erreur", detail });

/** Âge en heures d'une date ISO ; Infinity si elle est absente ou illisible. */
export function ageH(iso, now) {
  const t = Date.parse(iso ?? "");
  return Number.isFinite(t) ? (now - t) / HEURE : Infinity;
}

const duree = (h) =>
  !Number.isFinite(h)
    ? "date illisible"
    : h < 1
      ? `${Math.round(h * 60)} min`
      : `${h.toFixed(1)} h`;
const niveau = (n) => NIVEAUX[n] ?? "non lu";

/** Date du jour (AAAA-MM-JJ) et heure, à Paris. */
export function parisJour(now) {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(now));
  const g = (k) => p.find((x) => x.type === k)?.value;
  return { jour: `${g("year")}-${g("month")}-${g("day")}`, heure: Number(g("hour")) };
}

/** Le relevé est-il assez récent pour être jugé (sinon la sonde le relit, comme le navigateur) ? */
export const frais = {
  hydro: (j, now) => ageH(j?.fetchedAt, now) <= 10 / 60,
  relief: (j, now) => ageH(j?.t, now) <= 8 / 60,
};

/** Hauteurs (/api/hydro). `stations` : catalogue (code, name). */
export function verifHydro(j, { stations, now }) {
  if (!j || j.error) return [erreur("Hauteurs", `API en échec : ${j?.error ?? "réponse vide"}`)];
  const out = [];
  const obs = j.observations ?? {};
  const absentes = stations.filter((s) => !obs[s.code]);
  if (absentes.length > stations.length / 2) {
    out.push(
      erreur("Hauteurs : stations", `${absentes.length}/${stations.length} stations sans mesure`),
    );
  } else if (absentes.length) {
    out.push(
      avert("Hauteurs : stations", `sans mesure : ${absentes.map((s) => s.name).join(", ")}`),
    );
  } else {
    out.push(ok("Hauteurs : stations", `${stations.length}/${stations.length}`));
  }

  // Relevé du site : recalculé toutes les 90 s quand on le lit. Figé depuis
  // des heures, c'est que le recalcul échoue à chaque fois.
  const releve = ageH(j.fetchedAt, now);
  if (releve > 6) out.push(erreur("Hauteurs : relevé du site", `figé depuis ${duree(releve)}`));
  else if (releve > 0.5) out.push(avert("Hauteurs : relevé du site", `daté de ${duree(releve)}`));
  else out.push(ok("Hauteurs : relevé du site", `${duree(releve)}`));

  // Mesures : Hub'Eau publie souvent avec 2 à 3 h de retard ; le site date
  // toute mesure de plus de 2 h. Ici, on ne signale qu'un retard général.
  const ages = Object.values(obs).map((o) => ageH(o?.date, now));
  const fraiches = ages.filter((a) => a <= 2).length;
  const plusRecente = Math.min(Infinity, ...ages);
  if (plusRecente > 6) {
    out.push(avert("Hauteurs : mesures Hub'Eau", `aucune mesure depuis ${duree(plusRecente)}`));
  } else if (ages.length && fraiches < ages.length / 3) {
    out.push(
      avert("Hauteurs : mesures Hub'Eau", `${fraiches}/${ages.length} mesures de moins de 2 h`),
    );
  } else {
    out.push(ok("Hauteurs : mesures Hub'Eau", `${fraiches}/${ages.length} de moins de 2 h`));
  }
  if (j.remarks?.length) out.push(avert("Hauteurs : remarques", j.remarks.join(" ; ")));
  return out;
}

/** Niveaux officiels des tronçons dans le flux InfoVigiCru (1 = vert … 4 = rouge) → 0–3. */
export function niveauxOfficiels(geo, codes) {
  const voulus = new Set(codes);
  const out = {};
  for (const f of geo?.features ?? []) {
    const p = f?.properties ?? {};
    const code = String(p.CdEntCru || p.acroentcru || p.CdEntVigiCru || "");
    if (!voulus.has(code)) continue;
    const v = Number(p.NivInfViCr ?? p.nivInfovi);
    out[code] = v >= 1 && v <= 4 ? v - 1 : -1;
  }
  return out;
}

/**
 * Vigilance (/api/vigilance) face au flux officiel InfoVigiCru lu directement
 * (`officiel` : code → niveau, ou null s'il n'a pas pu être lu). La règle
 * d'or : le site ne montre jamais une vigilance plus basse que Vigicrues.
 */
export function verifVigilance(site, officiel, { codes, now }) {
  if (!site || site.error)
    return [erreur("Vigilance", `API en échec : ${site?.error ?? "réponse vide"}`)];
  const out = [];
  const lus = new Map((site.troncons ?? []).map((t) => [String(t.code), Number(t.level)]));
  const niv = (c) => (lus.has(c) && lus.get(c) >= 0 && lus.get(c) <= 3 ? lus.get(c) : -1);

  const nonLus = codes.filter((c) => niv(c) < 0);
  if (nonLus.length) out.push(avert("Vigilance : tronçons", `non lus : ${nonLus.join(", ")}`));
  else out.push(ok("Vigilance : tronçons", `${codes.length} lus`));

  const max = Math.max(-1, ...codes.map(niv));
  if (max >= 0 && !(Number(site.maxLevel) >= max)) {
    out.push(
      erreur(
        "Vigilance : niveau affiché",
        `en-tête ${niveau(site.maxLevel)}, tronçons jusqu'à ${niveau(max)}`,
      ),
    );
  }

  if (!officiel) {
    out.push(
      avert("Vigilance : comparaison Vigicrues", "flux InfoVigiCru non lu, comparaison impossible"),
    );
  } else {
    const plusBas = [];
    const plusHaut = [];
    for (const c of codes) {
      const o = officiel[c];
      if (!(o >= 0)) continue;
      const s = niv(c);
      if (s < o && (s >= 0 || o >= 1))
        plusBas.push(`${c} : site ${niveau(s)}, Vigicrues ${niveau(o)}`);
      else if (s > o) plusHaut.push(`${c} : site ${niveau(s)}, Vigicrues ${niveau(o)}`);
    }
    if (plusBas.length)
      out.push(
        erreur(
          "Vigilance : comparaison Vigicrues",
          `plus basse sur le site — ${plusBas.join(" ; ")}`,
        ),
      );
    else if (plusHaut.length)
      out.push(
        avert(
          "Vigilance : comparaison Vigicrues",
          `plus haute sur le site — ${plusHaut.join(" ; ")}`,
        ),
      );
    else out.push(ok("Vigilance : comparaison Vigicrues", "identique"));
  }

  const bulletin = ageH(site.bulletinAt, now);
  if (bulletin > 26)
    out.push(
      avert(
        "Vigilance : bulletin",
        site.bulletinAt ? `bulletin de ${duree(bulletin)}` : "heure du bulletin non lue",
      ),
    );
  else out.push(ok("Vigilance : bulletin", `publié il y a ${duree(bulletin)}`));

  const anciennes = ["apic", "flash"].filter((k) => site[k]?.ancienne);
  if (anciennes.length)
    out.push(avert("Vigilance : APIC et Flash", `carte ancienne : ${anciennes.join(", ")}`));
  if (site.remarks?.length) out.push(avert("Vigilance : remarques", site.remarks.join(" ; ")));
  return out;
}

/** Bulletin Crues 22 (/api/situation). */
export function verifSituation(j, { now }) {
  if (!j || j.error) return [erreur("Bulletin", `API en échec : ${j?.error ?? "réponse vide"}`)];
  if (!String(j.text ?? "").trim()) return [erreur("Bulletin", "texte vide")];
  const a = ageH(j.at, now);
  return [
    a > 1
      ? avert("Bulletin", `composé il y a ${duree(a)}`)
      : ok("Bulletin", `composé il y a ${duree(a)}`),
  ];
}

/**
 * Prévision 48 h (/api/prevision-j0) : émise chaque matin par le connecteur
 * (vers 10 h à Paris). Celle de la veille est admise jusqu'à midi.
 */
export function verifPrevision(j, { codes, now }) {
  if (!j || j.error)
    return [erreur("Prévision 48 h", `API en échec : ${j?.error ?? "réponse vide"}`)];
  const out = [];
  const { jour, heure } = parisJour(now);
  const veille = parisJour(now - 24 * HEURE).jour;
  const retard = Math.round((Date.parse(jour) - Date.parse(j.emission ?? "")) / (24 * HEURE));
  if (j.emission === jour || (j.emission === veille && heure < 12)) {
    out.push(ok("Prévision 48 h : émission", j.emission));
  } else if (retard === 1) {
    out.push(
      avert("Prévision 48 h : émission", `celle du ${j.emission}, pas encore celle du jour`),
    );
  } else {
    out.push(
      erreur("Prévision 48 h : émission", `dernière émission : ${j.emission ?? "illisible"}`),
    );
  }
  const vues = new Set((j.stations ?? []).map((s) => String(s.code)));
  const manquent = codes.filter((c) => !vues.has(c));
  if (manquent.length || j.manquantes?.length) {
    out.push(
      avert(
        "Prévision 48 h : stations",
        `manquantes : ${[...new Set([...manquent, ...(j.manquantes ?? []).map(String)])].join(", ")}`,
      ),
    );
  } else {
    out.push(ok("Prévision 48 h : stations", `${codes.length}/${codes.length}`));
  }
  if (j.releveAncien)
    out.push(avert("Prévision 48 h : relevé", "ancien (resservi faute de réponse du connecteur)"));
  return out;
}

/** Carte 3D (/api/relief). */
export function verifRelief(j, { codes, now }) {
  if (!j || j.error) return [erreur("Carte 3D", `API en échec : ${j?.error ?? "réponse vide"}`)];
  const out = [];
  const manquent = codes.filter((c) => !j.h?.[c]);
  if (manquent.length > codes.length / 2)
    out.push(erreur("Carte 3D : stations", `${manquent.length}/${codes.length} sans hauteur`));
  else if (manquent.length)
    out.push(avert("Carte 3D : stations", `sans hauteur : ${manquent.join(", ")}`));
  else out.push(ok("Carte 3D : stations", `${codes.length}/${codes.length}`));
  const a = ageH(j.t, now);
  if (a > 6) out.push(erreur("Carte 3D : relevé", `figé depuis ${duree(a)}`));
  else if (a > 0.25) out.push(avert("Carte 3D : relevé", `daté de ${duree(a)}`));
  else out.push(ok("Carte 3D : relevé", duree(a)));
  if (j.vig?.n == null) out.push(avert("Carte 3D : vigilance", "non lue"));
  if (j.remarques?.length) out.push(avert("Carte 3D : remarques", j.remarques.join(" ; ")));
  return out;
}

/**
 * Archivage horaire (/api/archive, état gardé dans le Runtime Cache) : un
 * passage par heure, à ± 15 min. Il écrit au moins deux fois par jour (le
 * bulletin Vigicrues de 10 h et de 16 h change l'instantané).
 */
export function verifArchive(j, { now }) {
  if (!j || j.error) return [erreur("Archive", `API en échec : ${j?.error ?? "réponse vide"}`)];
  const out = [];
  if (!j.dernierPassage) {
    out.push(
      avert("Archive : passage horaire", "état inconnu (aucun passage noté, ou état effacé)"),
    );
  } else {
    const a = ageH(j.dernierPassage, now);
    if (a > 3) out.push(erreur("Archive : passage horaire", `dernier passage il y a ${duree(a)}`));
    else out.push(ok("Archive : passage horaire", `il y a ${duree(a)}`));
  }
  if (j.dernierPassage) {
    const e = ageH(j.derniereEcriture, now);
    if (e > 30)
      out.push(
        avert(
          "Archive : écriture",
          j.derniereEcriture ? `dernière il y a ${duree(e)}` : "aucune écriture notée",
        ),
      );
    else out.push(ok("Archive : écriture", `dernière il y a ${duree(e)}`));
  }
  return out;
}

/** Marées (/api/coefficient), en contrôle complet : la clé api-maree.fr expire. */
export function verifMarees(j) {
  if (!j || j.error) return [erreur("Marées", `API en échec : ${j?.error ?? "réponse vide"}`)];
  const out = [];
  out.push(
    j.events?.length
      ? ok("Marées : heures", `${j.events.length} pleines et basses mers`)
      : erreur("Marées : heures", "aucune pleine ni basse mer"),
  );
  if (j.coeffError || !j.coeffSource) {
    out.push(
      erreur(
        "Marées : coefficients",
        `non lus (${j.coeffError ?? "sans source"}) — clé API_MAREE_KEY à vérifier`,
      ),
    );
  } else {
    out.push(ok("Marées : coefficients", j.coeffSource));
  }
  return out;
}

/** Page ou fichier statique : réponse 200, du bon type, non vide. */
export function verifPage(nom, { status, type, taille }, typeAttendu) {
  if (status !== 200) return [erreur(nom, `HTTP ${status}`)];
  if (typeAttendu && !String(type).includes(typeAttendu)) return [erreur(nom, `type ${type}`)];
  if (!(taille > 200)) return [erreur(nom, `réponse presque vide (${taille} o)`)];
  return [ok(nom, `${Math.round(taille / 1024)} Ko`)];
}

/**
 * Situation du moment, pour le rapport (et pour une future cadence de crise) :
 * vigilance, stations au-dessus de leur premier repère (s1, ou s2 quand le
 * SPC n'en publie que deux), APIC et Flash.
 */
export function situation({ hydro, vigilance, stations, now }) {
  const obs = hydro?.observations ?? {};
  const auDessus = stations
    .map((s) => ({ s, o: obs[s.code], repere: s.s1 ?? s.s2 }))
    .filter(({ o, repere }) => o && repere != null && ageH(o.date, now) <= 2 && o.heightM >= repere)
    .map(({ s, o, repere }) => `${s.name} (${o.heightM.toFixed(2)} m ≥ ${repere} m)`);
  const max = Number.isFinite(Number(vigilance?.maxLevel)) ? Number(vigilance.maxLevel) : -1;
  const apic = vigilance?.apic?.count ?? 0;
  const flash = vigilance?.flash?.count ?? 0;
  return {
    vigilance: niveau(max),
    auDessusRepere: auDessus,
    apic,
    flash,
    crise: max >= 1 || auDessus.length > 0 || apic > 0 || flash > 0,
  };
}

/** Statut d'ensemble (le pire) et empreinte des erreurs, pour ne pas répéter un ticket identique. */
export function bilan(controles) {
  const rang = { ok: 0, avertissement: 1, erreur: 2 };
  const pire = controles.reduce((m, c) => (rang[c.statut] > rang[m] ? c.statut : m), "ok");
  const empreinte = controles
    .filter((c) => c.statut === "erreur")
    .map((c) => c.nom)
    .sort()
    .join(" | ");
  return { statut: pire, empreinte };
}

/** Rapport lisible (Markdown) : erreurs, puis avertissements, puis le reste. */
export function rapport({ site, mode, debut, duree: dureeS, controles, situation: sit }) {
  const icone = { erreur: "❌", avertissement: "⚠️", ok: "✅" };
  const ordre = { erreur: 0, avertissement: 1, ok: 2 };
  const { statut } = bilan(controles);
  const lignes = [
    `## Sonde ${mode === "complet" ? "complète" : "légère"} de ${site} : ${icone[statut]} ${statut}`,
    "",
    `Passage du ${new Date(debut).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })} (heure de Paris), ${Math.round(dureeS)} s.`,
    "",
  ];
  if (sit) {
    lignes.push(
      `Situation : vigilance ${sit.vigilance}, APIC ${sit.apic}, Flash ${sit.flash}, ` +
        (sit.auDessusRepere.length
          ? `au-dessus du premier repère : ${sit.auDessusRepere.join(", ")}.`
          : "aucune station au-dessus de son premier repère."),
      "",
    );
  }
  lignes.push("| | Contrôle | Détail |", "|---|---|---|");
  for (const c of [...controles].sort((a, b) => ordre[a.statut] - ordre[b.statut])) {
    lignes.push(
      `| ${icone[c.statut]} | ${c.nom} | ${String(c.detail).replace(/\|/g, "/").replace(/\n/g, " ")} |`,
    );
  }
  return lignes.join("\n") + "\n";
}
