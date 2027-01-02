/**
 * Bulletin Crues 22 : court, il ne répète pas la carte. Il dit
 *   1. les points sensibles maintenant ;
 *   2. ce qui peut se dégrader d'ici 72 h, d'après les prévisions lues ;
 *   3. ce qu'on ne voit pas (stations muettes, sources non lues).
 * Quand rien ne ressort, une phrase dit ce qui a été regardé.
 *
 * Rien n'est écrit qui ne vienne des données reçues ; chaque point cite sa
 * source. Les seuils (`SEUILS`) sont des repères de lecture fixés ici, pas des
 * seuils officiels : la vigilance ne vient que de Vigicrues.
 */

export const SEUILS = {
  /** Écart à S1 (m) en dessous duquel une station est signalée. */
  procheS1M: 0.3,
  /** Montée (cm/h, sur 1 à 3 h) signalée même loin de S1. */
  monteeRapideCmH: 5,
  /** Horizon (h) d'une extrapolation au rythme actuel jusqu'à S1. */
  horizonS1H: 12,
  /** Pluie d'une journée (mm) sur sol plein. */
  pluieSolPleinMm: 15,
  /** Indice des sols de Météo-France (SIM2) à partir duquel le sol est « plein » (même repère que l'onglet Sols et le connecteur). */
  solPlein: 1,
  /** Pluie d'une journée (mm), quel que soit le sol. */
  pluieForteMm: 25,
  /** Cumul sur 3 jours (mm). */
  pluieCumul3jMm: 40,
  /** Grande marée. */
  coeffFort: 95,
  /** Vives-eaux, combinées à une surcote. */
  coeffVif: 80,
  /** Surcote (cm ; Shom, sinon pression) signalée seule, et avec des vives-eaux. */
  surcoteForteCm: 20,
  surcoteVifCm: 10,
  /** Rafales (km/h) de vent de mer à pleine mer. */
  rafaleMerKmh: 70,
  /** Pression (hPa) d'un creusement signalé. */
  creusementHpa: 995,
};

const HOUR = 3_600_000;
const fr = (v, d = 2) => v.toFixed(d).replace(".", ",");
const cm = (m) => Math.round(m * 100);

function paris(iso, opts) {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", ...opts }).format(
    new Date(iso),
  );
}
const hhmm = (iso) => paris(iso, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dayLabel = (iso, now) => {
  const d = paris(iso, { year: "numeric", month: "2-digit", day: "2-digit" });
  const n = paris(now, { year: "numeric", month: "2-digit", day: "2-digit" });
  const t = paris(new Date(Date.parse(now) + 24 * HOUR).toISOString(), {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  if (d === n) return "aujourd’hui";
  if (d === t) return "demain";
  return paris(iso, { weekday: "long", day: "numeric" });
};
const when = (iso, now) => `${dayLabel(iso, now)} ${hhmm(iso)}`;
/** « 2026-12-03 » → « jeudi 3 » (ou aujourd'hui / demain). */
const dateLabel = (date, now) => dayLabel(`${date}T12:00:00+01:00`, now);
/** Fin de la fenêtre de 72 h, en clair : « jeudi 31 décembre à 9 h 53 ». */
export function finFenetre(now) {
  const fin = new Date(Date.parse(now) + 72 * HOUR).toISOString();
  const jour = paris(fin, { weekday: "long", day: "numeric", month: "long" });
  const [h, m] = hhmm(fin).split(":").map(Number);
  return `${jour} à ${h} h${m ? ` ${String(m).padStart(2, "0")}` : ""}`;
}
const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
const list = (xs) =>
  xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} et ${xs.at(-1)}`;

const VIGI = ["vert", "jaune", "orange", "rouge"];

/** Nom court d'une station : « St-Julien [La Saudraie] » → « St-Julien ». */
const shortName = (name) => String(name || "").replace(/\s*\[.*\]\s*$/, "");
const where = (s) => `${s.river} à ${shortName(s.name)}`;

// ---------------------------------------------------------------- maintenant

function vigilancePoints(v) {
  const up = (v?.troncons ?? []).filter((t) => t.level >= 1);
  if (!up.length) return [];
  const max = Math.max(...up.map((t) => t.level));
  // Chaque tronçon avec son propre niveau, du plus haut au plus bas : un seul
  // tronçon orange ne met pas les autres en orange.
  const levels = [...new Set(up.map((t) => t.level))].sort((a, b) => b - a);
  const byLevel = levels.map(
    (l) =>
      `${VIGI[l]} sur ${list(up.filter((t) => t.level === l).map((t) => t.label))}`,
  );
  const top = up.filter((t) => t.level === max);
  const others = up.length - top.length;
  const spc = v.bulletin?.comment ? ` Vigicrues : « ${firstSentence(v.bulletin.comment)} »` : "";
  const next = v.bulletin?.nextUpdate
    ? ` Prochain bulletin au plus tard le ${v.bulletin.nextUpdate}.`
    : "";
  return [
    {
      id: "vigilance",
      niveau: max >= 2 ? "fort" : "moyen",
      texte: `Vigilance crues : ${byLevel.join(" ; ")}.${spc}${next}`,
      resume:
        `vigilance ${VIGI[max]} sur ${list(top.map((t) => t.label))}` +
        (others
          ? `, ${levels.length > 2 ? "moindre" : VIGI[levels[1]]} sur ${others} autre${others > 1 ? "s" : ""} tronçon${others > 1 ? "s" : ""}`
          : ""),
      source: "Vigicrues",
    },
  ];
}

function firstSentence(s) {
  const m = String(s).match(/^.*?[.!?](\s|$)/);
  const one = (m ? m[0] : String(s)).trim();
  return one.length > 220 ? `${one.slice(0, 217)}…` : one;
}

function alertPoints(card, id, label, source) {
  const communes = card?.communes ?? [];
  if (!communes.length) return [];
  const fort = communes.some((c) => c.niveau >= 2);
  const names = communes.slice(0, 5).map((c) => c.nom);
  const more = communes.length > 5 ? ` et ${communes.length - 5} autres` : "";
  return [
    {
      id,
      niveau: fort ? "fort" : "moyen",
      resume: `${label.split(" (")[0].toLowerCase()} sur ${communes.length} commune${communes.length > 1 ? "s" : ""}`,
      texte: `${label} : ${communes.length} commune${communes.length > 1 ? "s" : ""} du 22 (${names.join(", ")}${more})${card.echeance ? `, créneau ${card.echeance}` : ""}. Ruissellement et petits cours d’eau non suivis par les stations.`,
      source,
    },
  ];
}

/** Heure à laquelle S1 serait atteint au rythme actuel ; null si pas de hausse ou au-delà de l'horizon. */
export function etaS1(s, now) {
  if (s.heightM == null || s.s1 == null || !(s.cmh > 0) || s.heightM >= s.s1) return null;
  const h = cm(s.s1 - s.heightM) / s.cmh;
  if (h > SEUILS.horizonS1H) return null;
  return new Date(Date.parse(s.observedAt ?? now) + h * HOUR).toISOString();
}

/**
 * La plus basse crue connue d'une station, en mots : « la crue de 2010 ». C'est
 * celle de S1, ou de S2 quand le SPC n'en publie que deux (Jugon-les-Lacs) :
 * `s.s1` et `s.s1Label` portent alors celles de S2.
 */
function crue(s) {
  const an = String(s.s1Label ?? "").match(/\d{4}/g)?.at(-1);
  return an ? `la crue de ${an}` : "sa plus basse crue connue";
}
/** « de la crue de 2010 ». */
const deLaCrue = (s) => `de ${crue(s)}`;

function stationPoints(stations, now) {
  const out = [];
  for (const s of stations) {
    if (s.heightM == null) continue;
    const trend =
      s.cmh == null
        ? ""
        : s.cmh > 0
          ? `, +${fr(s.cmh, 1)} cm/h`
          : s.cmh < 0
            ? `, ${fr(s.cmh, 1)} cm/h`
            : ", stable";
    const ref = s.s1 == null ? "" : `${s.s1Label ? `${s.s1Label}, ` : ""}${fr(s.s1)} m`;
    if (s.s1 != null && s.heightM >= s.s1) {
      // Hauteur au cm : à égalité, la station atteint le repère sans le dépasser.
      const at = cm(s.heightM) === cm(s.s1);
      out.push({
        id: `s1-${s.code}`,
        niveau: "fort",
        rang: 0,
        resume: `${where(s)} ${at ? `au niveau ${deLaCrue(s)}` : `au-dessus ${deLaCrue(s)}`}`,
        texte: `${where(s)} : ${fr(s.heightM)} m, ${at ? "au niveau de" : "au-dessus de"} la plus basse crue connue (${ref})${trend}.`,
        source: "Hub’Eau",
      });
      continue;
    }
    const eta = etaS1(s, now);
    const gap = s.s1 == null ? null : s.s1 - s.heightM;
    if (eta) {
      out.push({
        id: `eta-${s.code}`,
        niveau: "fort",
        rang: 1,
        resume: `${where(s)} pourrait atteindre le niveau ${deLaCrue(s)} vers ${hhmm(eta)}`,
        texte: `${where(s)} : ${fr(s.heightM)} m${trend}. Au rythme actuel, le niveau ${deLaCrue(s)} (${fr(s.s1)} m) serait atteint vers ${when(eta, now)}.`,
        source: "Hub’Eau, extrapolation au rythme des 3 dernières heures",
      });
    } else if (gap != null && gap <= SEUILS.procheS1M && !(s.cmh < 0)) {
      out.push({
        id: `proche-${s.code}`,
        niveau: "moyen",
        rang: 2,
        resume: `${where(s)} à ${cm(gap)} cm sous ${crue(s)}`,
        texte: `${where(s)} : ${fr(s.heightM)} m, à ${cm(gap)} cm sous ${crue(s)} (${fr(s.s1)} m)${trend}.`,
        source: "Hub’Eau",
      });
    } else if (s.cmh != null && s.cmh >= SEUILS.monteeRapideCmH) {
      out.push({
        id: `montee-${s.code}`,
        niveau: "moyen",
        rang: 3,
        resume: `${where(s)} monte vite`,
        texte: `${where(s)} monte vite : +${fr(s.cmh, 1)} cm/h, ${fr(s.heightM)} m${gap != null ? `, encore ${cm(gap)} cm sous ${crue(s)}` : ""}.`,
        source: "Hub’Eau",
      });
    }
    if (s.forecastMax && s.s1 != null && s.forecastMax.h >= s.s1 - SEUILS.procheS1M) {
      out.push({
        id: `prev-${s.code}`,
        niveau: s.forecastMax.h >= s.s1 ? "fort" : "moyen",
        rang: 1,
        resume: `${where(s)} : prévision Vigicrues ${fr(s.forecastMax.h)} m`,
        texte: `${where(s)} : Vigicrues prévoit jusqu’à ${fr(s.forecastMax.h)} m ${when(s.forecastMax.t, now)} (${crue(s)} : ${fr(s.s1)} m).`,
        source: "Vigicrues, prévision",
      });
    }
  }
  return out.sort((a, b) => a.rang - b.rang).map(({ rang: _r, ...p }) => p);
}

// ---------------------------------------------------------------- 72 heures

function rainWatch(zones, now) {
  const out = [];
  for (const z of zones ?? []) {
    const days = (z.days ?? []).slice(0, 3).filter((d) => d.mm != null);
    if (!days.length) continue;
    const wettest = days.reduce((a, d) => (d.mm > a.mm ? d : a));
    const total = days.reduce((a, d) => a + d.mm, 0);
    const wet = z.sol?.v != null && z.sol.v >= SEUILS.solPlein;
    const why = [];
    if (wet && wettest.mm >= SEUILS.pluieSolPleinMm) why.push("sol");
    if (wettest.mm >= SEUILS.pluieForteMm) why.push("forte");
    if (total >= SEUILS.pluieCumul3jMm) why.push("cumul");
    if (!why.length) continue;
    const soil =
      z.sol?.v == null
        ? "humidité du sol non lue"
        : `sol ${z.sol.mot} le ${z.sol.jour} (indice ${z.sol.v.toFixed(2).replace(".", ",")})`;
    out.push({
      id: `pluie-${z.id}`,
      niveau: wet || wettest.mm >= SEUILS.pluieForteMm ? "fort" : "moyen",
      resume: `${Math.round(wettest.mm)} mm ${dateLabel(wettest.date, now)} sur ${wet ? "sol plein" : "le secteur"} de ${z.name}`,
      texte: `${z.name} : ${Math.round(wettest.mm)} mm prévus ${dateLabel(wettest.date, now)}, sur la journée entière (${Math.round(total)} mm sur 3 jours, aujourd’hui compris), ${soil}. ${list(z.rivers)} peuvent réagir vite.`,
      source: "Météo-France (pluie via Open-Meteo, sols)",
    });
  }
  return out;
}

function coastWatch(coast, now) {
  const out = [];
  const pms = (coast?.highs ?? []).filter(
    (e) => Date.parse(e.t) > Date.parse(now) && Date.parse(e.t) <= Date.parse(now) + 72 * HOUR,
  );
  for (const pm of pms) {
    const reasons = [];
    if (pm.coeff != null && pm.coeff >= SEUILS.coeffFort) reasons.push(`coeff ${pm.coeff}`);
    else if (
      pm.coeff != null &&
      pm.coeff >= SEUILS.coeffVif &&
      (pm.surgeCm ?? 0) >= SEUILS.surcoteVifCm
    )
      reasons.push(`coeff ${pm.coeff}`);
    if (
      (pm.surgeCm ?? 0) >= SEUILS.surcoteForteCm ||
      (reasons.length && (pm.surgeCm ?? 0) >= SEUILS.surcoteVifCm)
    ) {
      reasons.push(
        pm.surgeShom
          ? `mer plus haute d’environ ${pm.surgeCm} cm que la marée calculée (vent et pression)`
          : `pression ${Math.round(pm.hpa)} hPa, surcote barométrique ≈ +${pm.surgeCm} cm`,
      );
    }
    if (pm.onshore && (pm.gust ?? 0) >= SEUILS.rafaleMerKmh)
      reasons.push(`rafales ${Math.round(pm.gust)} km/h de vent de mer`);
    if (!reasons.length) continue;
    const strong = reasons.length >= 2 || (pm.coeff ?? 0) >= SEUILS.coeffFort;
    out.push({
      id: `pm-${pm.t}`,
      niveau: strong ? "fort" : "moyen",
      resume: `pleine mer ${when(pm.t, now)} : ${list(reasons.map((r) => r.split(",")[0]))}`,
      texte: `Pleine mer ${when(pm.t, now)} (${coast.harbor}, cote ≈ ${fr(pm.h)} m) : ${list(reasons)}. Points bas du littoral et exutoires des rivières à surveiller.`,
      source:
        `${coast.source ?? "source de la marée non précisée"} (marée), Open-Meteo (pression, vent)` +
        (pm.surgeShom ? `, Shom (surcote prévue, ${pm.surgeShom})` : "") +
        (pm.coeff != null && !/api-maree/.test(coast.source ?? "") ? ", api-maree.fr (coefficient)" : ""),
    });
  }
  // Une seule ligne par épisode : les deux pleines mers les plus marquées.
  return out.sort((a, b) => (a.niveau === b.niveau ? 0 : a.niveau === "fort" ? -1 : 1)).slice(0, 2);
}

function pressureWatch(pressure, coastItems, now) {
  if (!pressure || pressure.hpa > SEUILS.creusementHpa || coastItems.length) return [];
  return [
    {
      id: "creusement",
      niveau: "moyen",
      resume: `creusement à ${Math.round(pressure.hpa)} hPa ${dayLabel(pressure.t, now)}`,
      texte: `Creusement prévu : ${Math.round(pressure.hpa)} hPa ${when(pressure.t, now)}${pressure.gust ? `, rafales jusqu’à ${Math.round(pressure.gust)} km/h` : ""}.`,
      source: "Open-Meteo",
    },
  ];
}

// ---------------------------------------------------------------- établissements

/** PPR qui couvrent la submersion marine. */
export const PPR_SUBMERSION = [
  "PPRL-i de la baie de Saint-Brieuc",
  "PPRi-sm de Perros-Guirec",
  "PPRi-sm d’Erquy et Pléneuf-Val-André",
];
/** Communes de ces PPR, pour y chercher les établissements sensibles. */
export const COMMUNES_SUBMERSION = [
  "Perros-Guirec",
  "Erquy",
  "Pléneuf-Val-André",
  "Hillion",
  "Yffiniac",
  "Plérin",
  "Langueux",
  "Saint-Brieuc",
];

/** Périmètre d'établissements à chercher pour un point du bulletin. */
function enjeuxKeys(item, b) {
  const m = item.id.match(/^(?:s1|eta|proche|montee|prev)-(.+)$/);
  if (m) return [`station:${m[1]}`];
  if (item.id === "vigilance")
    return (b.vigilance?.troncons ?? [])
      .filter((t) => t.level >= 1)
      .map((t) => `troncon:${t.code}`);
  if (item.id.startsWith("pm-")) return ["littoral"];
  return [];
}

/** Clés de périmètre que le serveur doit lire avant la rédaction finale. */
export function enjeuxRequests(b) {
  const r = composeBulletin({ ...b, enjeux: null });
  return [...new Set([...r.points, ...r.surveiller].flatMap((p) => enjeuxKeys(p, b)))];
}

/** « le tronçon BT14 (48 communes) » → « le secteur de vigilance (48 communes) ». */
const sansCode = (zone) => zone.replace(/le tronçon BT\d+/, "le secteur de vigilance");

/**
 * Phrase des établissements sensibles en zone d'un ou plusieurs périmètres
 * (connecteur Crues 22). Le périmètre est dit : pour une station, c'est tout son
 * tronçon de vigilance (communes du RIC), pas les abords de la station.
 */
function enjeuxPhrase(sums) {
  if (!sums.length || sums.some((x) => x == null)) return null;
  const seen = new Set();
  const zone = sums.flatMap((x) => x.en_zone).filter((e) => !seen.has(e.nom) && seen.add(e.nom));
  const prox = sums.reduce((a, x) => a + x.proximite, 0);
  const zones = [...new Set(sums.map((x) => x.zone && sansCode(x.zone)).filter(Boolean))];
  const sur = zones.length ? ` sur ${list(zones)}` : "";
  if (!zone.length && !prox)
    return `Aucun établissement sensible recensé en zone inondable cartographiée${sur || " sur ce périmètre"}.`;
  const names = zone
    .slice(0, 4)
    .map(
      (e) =>
        `${e.nom} (${[e.commune, e.places ? `${e.places} places` : null, e.detail].filter(Boolean).join(", ")})`,
    );
  const more = zone.length > 4 ? ` et ${zone.length - 4} autres` : "";
  const parts = [];
  if (zone.length)
    parts.push(
      `Établissement${zone.length > 1 ? "s" : ""} sensible${zone.length > 1 ? "s" : ""} en zone inondable${sur} : ${names.join(", ")}${more}`,
    );
  if (prox)
    parts.push(
      `${prox} ${zone.length ? "autre" : `établissement sensible${sur}`}${prox > 1 && zone.length ? "s" : ""} à moins de 50 m d’une zone`,
    );
  return `${parts.join(" ; ")}.`;
}

function withEnjeux(item, b, said) {
  if (!b.enjeux) return item;
  const keys = enjeuxKeys(item, b);
  if (!keys.length) return item;
  const sums = keys.map((k) => b.enjeux[k]);
  let phrase = enjeuxPhrase(sums);
  if (!phrase) return item;
  // Mêmes établissements qu'un point déjà rédigé (deux stations du même tronçon ;
  // le connecteur peut y ajouter la commune de la station) : on renvoie au premier.
  const same = JSON.stringify(sums.map((x) => [x.en_zone.map((e) => e.nom).sort(), x.proximite]));
  const zones = [
    ...new Set(
      sums.map((x) => x.zone && sansCode(x.zone).replace(/\s*\(\d+ communes?\)$/, "")).filter(Boolean),
    ),
  ];
  if (said.has(same))
    phrase = `Établissements sensibles${zones.length ? ` sur ${list(zones)}` : ""} : voir plus haut.`;
  else said.add(same);
  const ppr = item.id.startsWith("pm-")
    ? ` Zones de submersion : ${list(PPR_SUBMERSION.map((n) => n.replace(/^PPR\S*\s+(?:de la |de |d’)/, "").replace(" et ", "–")))}.`
    : "";
  return {
    ...item,
    texte: `${item.texte}${ppr} ${phrase}`,
    source: `${item.source} ; établissements : connecteur Crues 22 (PPR, Atlas des zones inondables)`,
  };
}

// ---------------------------------------------------------------- synthèse

function calmLine(b) {
  const parts = [];
  const tr = b.vigilance?.troncons ?? [];
  if (tr.length && tr.every((t) => t.level === 0))
    parts.push(`vigilance verte sur les ${tr.length} tronçons`);
  const apic = b.apic?.communes?.length ?? 0;
  const flash = b.flash?.communes?.length ?? 0;
  if (b.apic && !b.apic.error && !apic && b.flash && !b.flash.error && !flash)
    parts.push("aucune alerte de pluies intenses ni de crues soudaines");
  const read = (b.stations ?? []).filter((s) => s.heightM != null && s.s1 != null);
  if (read.length) {
    const closest = [...read].sort((a, c) => a.s1 - a.heightM - (c.s1 - c.heightM))[0];
    const rising = read.filter((s) => (s.cmh ?? 0) >= 1).length;
    parts.push(
      `${read.length} stations sous leur plus basse crue connue, ${rising ? `${rising} en légère hausse` : "aucune en hausse"} (la plus proche : ${where(closest)}, à ${cm(closest.s1 - closest.heightM)} cm sous ${crue(closest)})`,
    );
  }
  // Cumul sur 3 jours calendaires, aujourd'hui compris : le même que l'onglet Météo,
  // avec le secteur nommé (un chiffre seul se comparait au « 24 h à venir » d'une autre ville).
  const rain = (b.zones ?? []).map((z) => ({
    name: z.name,
    mm: (z.days ?? []).slice(0, 3).reduce((a, d) => a + (d.mm ?? 0), 0),
  }));
  if (rain.length) {
    const top = rain.reduce((a, r) => (r.mm > a.mm ? r : a));
    parts.push(
      `au plus ${Math.round(top.mm)} mm de pluie prévus sur 3 jours, aujourd’hui compris (secteur de ${top.name})`,
    );
  }
  if (b.pressure) parts.push(`pression minimale prévue ${Math.round(b.pressure.hpa)} hPa`);
  return parts.length ? `${parts[0][0].toUpperCase()}${parts.join(" ; ").slice(1)}.` : "";
}

/**
 * Pour le site en direct : sans la vigilance, les hauteurs ou la pluie prévue,
 * « calme » ne veut rien dire ; le bulletin devient « inconnu ». Le rejeu d'une
 * archive à trous ne passe pas par ici.
 */
export function signalerInconnu(bulletin, b) {
  const manquent = [
    ...(b.vigilance?.troncons?.length ? [] : ["la vigilance"]),
    ...((b.stations ?? []).some((s) => s.heightM != null) ? [] : ["les hauteurs des rivières"]),
    ...(b.zones?.length ? [] : ["la pluie prévue"]),
  ];
  if (bulletin.etat !== "calme" || !manquent.length) return bulletin;
  const pluriel = manquent.length > 1 || manquent[0].startsWith("les");
  const titre = `Situation inconnue : ${list(manquent)} ${pluriel ? "n’ont pas été lues" : "n’a pas été lue"}. Ne pas en conclure au calme.`;
  return { ...bulletin, etat: "inconnu", titre, calme: null, text: bulletin.text.replace(bulletin.titre, titre).replace(bulletin.calme ? `\n${bulletin.calme}` : "", "") };
}

function blindSpots(b) {
  const out = [];
  const mute = (b.stations ?? []).filter((s) => s.heightM == null);
  if (mute.length) {
    const veille = mute.filter((s) => s.veille);
    const names = mute.slice(0, 4).map((s) => `${shortName(s.name)}${s.age ? ` (${s.age})` : ""}`);
    out.push(
      `${mute.length} station${mute.length > 1 ? "s" : ""} sans mesure récente : ${names.join(", ")}${mute.length > 4 ? "…" : ""}${veille.length ? ` — dont ${veille.length} de veille` : ""}`,
    );
  }
  if (!b.vigilance?.troncons?.length) out.push("vigilance des tronçons non lue");
  if (b.apic?.error) out.push("alertes pluies intenses non lues");
  if (b.flash?.error) out.push("alertes crues soudaines non lues");
  if (!b.zones?.length) out.push("prévisions de pluie non lues");
  if (b.coast && !b.coast.coeffAvailable) out.push("coefficients de marée non disponibles");
  if (b.coast && !b.coast.highs?.length) out.push("marées non lues");
  out.push("ruissellement, voirie et lâchers d’ouvrage ne sont pas suivis ici");
  return `${out[0][0].toUpperCase()}${out.join(" ; ").slice(1)}.`;
}

/**
 * @param {object} b briques lues par le serveur (voir situation.server.ts)
 */
export function composeBulletin(b) {
  const now = b.at;
  // Phrases d'établissements déjà écrites : une liste n'est donnée qu'une fois.
  const said = new Set();
  const points = [
    ...vigilancePoints(b.vigilance),
    ...alertPoints(b.apic, "apic", "Alerte pluies intenses", "Météo-France"),
    ...alertPoints(b.flash, "flash", "Alerte crues soudaines", "Vigicrues Flash / DGPR"),
    ...stationPoints(b.stations ?? [], now),
  ].map((p) => withEnjeux(p, b, said));
  const coast = coastWatch(b.coast, now);
  const surveiller = [
    ...rainWatch(b.zones, now),
    ...coast,
    ...pressureWatch(b.pressure, coast, now),
  ].map((p) => withEnjeux(p, b, said));

  const fort = [...points, ...surveiller].some((p) => p.niveau === "fort");
  // « d'ici 72 h » ne dit pas d'où l'on part : on écrit la date et l'heure de fin.
  const jusqua = finFenetre(now);
  const etat = points.length || surveiller.length ? (fort ? "vigilance" : "attention") : "calme";
  const counts = [
    points.length
      ? `${points.length} point${points.length > 1 ? "s" : ""} sensible${points.length > 1 ? "s" : ""}`
      : null,
    surveiller.length
      ? `${surveiller.length} évolution${surveiller.length > 1 ? "s" : ""} à surveiller d’ici ${jusqua}`
      : null,
  ]
    .filter(Boolean)
    .join(", ");
  // Les deux faits les plus graves (forts d'abord, points avant prévisions) nommés dans le titre.
  const top = [...points, ...surveiller]
    .map((p, i) => ({ p, i }))
    .sort((a, c) => (a.p.niveau === c.p.niveau ? a.i - c.i : a.p.niveau === "fort" ? -1 : 1))
    .slice(0, 2)
    .map(({ p }) => p.resume);
  const titre =
    etat === "calme"
      ? `Situation calme : aucun point sensible, et rien dans les prévisions lues n’annonce de dégradation d’ici ${jusqua}.`
      : `${cap(list(top))}. ${cap(counts)}.`;

  const calme = etat === "calme" ? calmLine(b) : null;
  const angles = blindSpots(b);
  const stamp = paris(now, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

  const lines = [
    `Bulletin Crues 22 — ${stamp}. ${titre}`,
    ...(points.length ? ["Points sensibles :", ...points.map((p) => `- ${p.texte}`)] : []),
    ...(surveiller.length
      ? [`À surveiller d’ici ${jusqua} :`, ...surveiller.map((p) => `- ${p.texte}`)]
      : []),
    ...(calme ? [calme] : []),
    `Non vu : ${angles}`,
  ];
  return { at: now, jusqua, etat, titre, points, surveiller, calme, angles, text: lines.join("\n") };
}
