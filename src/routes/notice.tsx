/**
 * Notice d'utilisation, servie sur /notice. Le texte est celui du dépôt
 * (`docs/notice-utilisation.md`), converti en HTML à la construction et au
 * rendu serveur : une seule source pour le dépôt et pour le site.
 */
import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Marked, type Tokens } from "marked";
import source from "../../docs/notice-utilisation.md?raw";

/** « 5. Horaires de mise à jour » → « horaires-de-mise-a-jour ». */
function slug(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^[\d.\s]+/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const plain = (s: string) => s.replace(/[*_`]/g, "");

const marked = new Marked({
  gfm: true,
  renderer: {
    heading({ tokens, depth, text }: Tokens.Heading) {
      const inner = this.parser.parseInline(tokens);
      if (depth === 1) return "";
      return `<h${depth} id="${slug(plain(text))}">${inner}</h${depth}>\n`;
    },
    link({ href, tokens }: Tokens.Link) {
      const inner = this.parser.parseInline(tokens);
      // Lien relatif : il ne mènerait nulle part depuis le site, texte seul.
      if (!/^https?:\/\//.test(href)) return inner;
      return `<a href="${href}" target="_blank" rel="noreferrer">${inner}</a>`;
    },
  },
});

// Le titre du fichier (« Crues 22 — notice d’utilisation ») est remplacé par le bandeau.
const tokens = marked.lexer(source);
const toc = tokens
  .filter((t): t is Tokens.Heading => t.type === "heading" && t.depth === 2)
  .map((t) => ({ id: slug(plain(t.text)), label: plain(t.text) }));
const html = marked.parser(tokens);

export const Route = createFileRoute("/notice")({
  head: () => ({
    meta: [
      { title: "Notice d’utilisation · Crues 22" },
      {
        name: "description",
        content:
          "Mode d’emploi de Crues 22 : onglets, informations données, horaires de mise à jour, limites d’usage et outils liés.",
      },
    ],
  }),
  component: Notice,
});

function Notice() {
  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-10 bg-navy px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/favicon.svg"
              alt=""
              width={28}
              height={28}
              className="size-7 shrink-0 rounded-md bg-white"
            />
            <h1 className="truncate text-lg font-bold tracking-tight">Notice d’utilisation</h1>
          </div>
          <a
            href="/"
            className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-[10px] px-2.5 text-sm font-medium text-white/90 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <ArrowLeft className="size-[18px]" aria-hidden />
            Retour<span className="hidden sm:inline"> au site</span>
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6">
        <nav
          aria-label="Sommaire"
          className="mb-6 rounded-xl border border-border bg-surface px-4 py-3"
        >
          <h2 className="text-sm font-semibold text-navy">Sommaire</h2>
          <ol className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {toc.map((t) => (
              <li key={t.id}>
                <a href={`#${t.id}`} className="text-accent hover:underline">
                  {t.label}
                </a>
              </li>
            ))}
          </ol>
          {/* Page statique (public/licence/), hors du routeur : lien plein. */}
          <p className="mt-3 border-t border-border pt-3 text-sm">
            Logiciel libre sous EUPL 1.2 :{" "}
            <a href="/licence/" className="font-semibold text-accent hover:underline">
              Lire la licence
            </a>
          </p>
        </nav>
        <article
          className="notice-md rounded-xl border border-border bg-surface px-4 py-5 sm:px-6"
          // Texte du dépôt, écrit pour le site : pas de contenu venu d'un visiteur.
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </main>
    </div>
  );
}
