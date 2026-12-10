/* Pando come app web: questo piccolo lavoratore tiene una copia dei file della pagina,
   così Pando si apre anche senza internet.
   I tuoi dati non passano di qui: stanno nella memoria del browser, e non vanno da nessuna parte.
   Con internet si prende sempre la versione nuova dei file; senza, quella tenuta da parte. */
var VERSIONE = "pando-17";
var FILE = [
  "./", "index.html", "stile.css", "prima.js", "tavola.js", "guida.js", "app.js", "sottofondo.js",
  "partenza-esempio.json", "manifest.webmanifest",
  "icone/pando-32.png", "icone/pando-192.png", "icone/pando-512.png",
  "icone/pando-maschera-512.png", "icone/apple-touch-icon.png"
];

self.addEventListener("install", function (e) {
  // «reload»: i file si prendono freschi dal sito, non dalla copia che il browser tiene per qualche minuto
  e.waitUntil(caches.open(VERSIONE).then(function (c) {
    return c.addAll(FILE.map(function (f) { return new Request(f, { cache: "reload" }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (nomi) {
    return Promise.all(nomi.filter(function (n) { return n.indexOf("pando-") === 0 && n !== VERSIONE; })
      .map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (e) {
  var r = e.request;
  var url = new URL(r.url);
  // Solo i file di Pando: niente richieste ad altri siti, niente /api del programma del Mac
  if (r.method !== "GET" || url.origin !== self.location.origin || url.pathname.indexOf("/api/") !== -1) return;
  e.respondWith(
    // «no-cache»: si chiede sempre al sito se c'è una versione nuova, anche subito dopo una pubblicazione
    fetch(new Request(r, { cache: "no-cache" })).then(function (risposta) {
      if (risposta.ok) {
        var copia = risposta.clone();
        caches.open(VERSIONE).then(function (c) { c.put(r, copia); });
      }
      return risposta;
    }).catch(function () {
      return caches.match(r, { ignoreSearch: true }).then(function (x) {
        return x || (r.mode === "navigate" ? caches.match("index.html") : Response.error());
      });
    })
  );
});
