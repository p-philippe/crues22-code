// Fréquentation (Vercel Web Analytics), à l'adresse publique seulement : ni les copies du site ni les essais ne sont comptés.
// L'adresse de la page part sans ses paramètres ni son ancre. Les navigateurs automatiques sont ignorés par Vercel.
if (location.hostname === "crues22.vercel.app") {
  window.va = function () {
    (window.vaq = window.vaq || []).push(arguments);
  };
  window.va("beforeSend", (e) => ({ ...e, url: e.url.split(/[?#]/)[0] }));
  const s = document.createElement("script");
  s.src = "/_vercel/insights/script.js";
  s.defer = true;
  document.head.append(s);
}
