/**
 * Lecture du bulletin publié sur vigicrues.gouv.fr.
 * On reprend les phrases de la page, on n’en écrit pas d’autres.
 */

const SCOPE = [
  ["BT13", "Leguer - Guindy - Jaudy"],
  ["BT14", "Trieux - Leff - Gouët"],
  ["BT15", "Gouessant - Arguenon - Rance"],
  ["BT2", "Aulne"],
  ["BT5", "Blavet"],
  ["BT7", "Oust"],
];

export function parseBulletinPage(html) {
  if (!html || typeof html !== "string") return { error: "page vide" };
  const comment = paragraphsAfter(html, "Commentaire général sur la situation");
  const dates = [...html.matchAll(/<dd class="report-infos-def">\s*([\s\S]*?)\s*<\/dd>/g)].map((m) => decode(m[1]));
  const max = html.match(/<strong class="label[^"]*">\s*([\s\S]*?)\s*<\/strong>/);
  if (!comment || !dates[0]) return { error: "bulletin illisible" };
  return {
    error: null,
    comment,
    published: dates[0],
    nextUpdate: dates[1] || null,
    maxLabel: max ? decode(max[1]).toLowerCase() : null,
    troncons: scopeRows(parseRows(html), comment),
  };
}

function paragraphsAfter(html, title) {
  const h2 = new RegExp(`<h2[^>]*>\\s*${title}\\s*</h2>`, "i");
  const found = h2.exec(html);
  if (!found) return null;
  const rest = html.slice(found.index + found[0].length);
  const end = rest.search(/<h2[\s>]|<\/main>/i);
  const block = end < 0 ? rest : rest.slice(0, end);
  const parts = [...block.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => decode(m[1])).filter(Boolean);
  return parts.length ? parts.join(" ") : null;
}

function parseRows(html) {
  const at = html.search(/Situation hydrologique/i);
  if (at < 0) return [];
  const end = html.indexOf("</main>", at);
  const slice = html.slice(at, end < 0 ? html.length : end);
  const rows = [];
  for (const tr of slice.match(/<tr[\s\S]*?<\/tr>/gi) || []) {
    const cells = [...tr.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((m) => decode(m[1]));
    if (cells.length < 2 || /tronçon/i.test(cells[0])) continue;
    rows.push({ name: cells[0], level: cells[1], comment: cells.slice(2).join(" ") });
  }
  return rows;
}

function scopeRows(rows, general) {
  const out = [];
  for (const row of rows) {
    const hit = SCOPE.find(([, label]) => norm(label) === norm(row.name));
    if (!hit || !row.comment) continue;
    const generic = norm("Pas de vigilance particulière requise.");
    if (norm(row.level) === "vert" && (norm(row.comment) === norm(general) || norm(row.comment) === generic)) continue;
    out.push({ code: hit[0], name: hit[1], comment: row.comment });
  }
  return out;
}

function norm(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function decode(s) {
  return String(s || "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;|&#39;/g, "'")
    .replace(/&eacute;/g, "é")
    .replace(/&egrave;/g, "è")
    .replace(/&ecirc;/g, "ê")
    .replace(/&agrave;/g, "à")
    .replace(/&ccedil;/g, "ç")
    .replace(/&ocirc;/g, "ô")
    .replace(/&icirc;/g, "î")
    .replace(/&ugrave;/g, "ù")
    .replace(/&oelig;/g, "œ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/\s+/g, " ")
    .trim();
}
