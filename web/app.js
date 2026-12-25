/* Pando, la pagina.
   Legge i dati dal programma locale, li mostra e li salva a ogni modifica. */
"use strict";

var FASI = ["seme", "germoglio", "fusto", "fiore", "frutto"];
var COLORI = [
  ["#5f7a52", "verde salvia"],
  ["#4d6a3c", "verde foglia"],
  ["#4f6170", "ardesia"],
  ["#7a4f63", "prugna"],
  ["#a07a2a", "ocra"],
  ["#8a5a3b", "terra"],
  ["#6e6496", "erica"],
  ["#5c5346", "seppia"]
];
var SCADENZE_IN_VISTA = 3;
var POSTI_OGGI = 3;

/* Le icone degli ambiti (disegnate in index.html) */
var ICONE_AMBITO = [
  ["scuola", "lente sulla foglia"],
  ["podcast", "orecchio di mare"],
  ["musica", "uccello che canta"],
  ["app", "favo d'api"],
  ["scrittura", "felce"],
  ["arte", "farfalla"],
  ["fotografia", "libellula"],
  ["casa", "nido"],
  ["cucina", "melagrana"],
  ["salute", "camomilla"],
  ["viaggi", "rondine"],
  ["lavoro", "formica"],
  ["lettura", "erbario"],
  ["famiglia", "ghiande"],
  ["giardino", "carota"],
  ["sport", "lepre"],
  ["conti", "pigna"],
  ["comunita", "stormo"],
  ["video", "gufo"],
  ["artigianato", "lumaca"]
];

/* Etichette di partenza delle cinque fasi, per tipo di progetto.
   Si possono cambiare per ogni singolo progetto dalla sua pagina. */
var TIPI_PREDEFINITI = [
  { nome: "progetto", etichette: ["idea", "preparazione", "realizzazione", "rifinitura", "finito"] },
  { nome: "scrittura", etichette: ["idea", "scaletta", "stesura", "revisione", "pubblicato"] },
  { nome: "studio", etichette: ["argomento", "studio", "ripasso", "prova", "superato"] },
  { nome: "viaggio o evento", etichette: ["idea", "organizzazione", "prenotazioni", "il giorno", "ricordi"] },
  { nome: "lavori in casa", etichette: ["idea", "preventivi", "lavori", "rifiniture", "finito"] },
  { nome: "orto", etichette: ["semina", "germoglio", "crescita", "fioritura", "raccolto"] },
  { nome: "musica o video", etichette: ["idea", "provino", "registrazione", "montaggio", "pubblicato"] },
  { nome: "app o sito", etichette: ["idea", "prototipo", "sviluppo", "prove", "pubblicato"] }
];
var ETICHETTE_GENERICHE = ["idea", "preparazione", "realizzazione", "rifinitura", "finito"];

var stato = {
  dati: null,
  focus: "tutto", // la scrivania: "tutto", "ambito:id", "progetto:id", "creare", "sistemare"
  mostraFrutti: false,
  inSalvataggio: false,
  daSalvare: false,
  attivita: {}, // le date di modifica lette dalle cartelle dei progetti
  bloccato: false // dopo un conflitto non si salva più finché non si ricarica
};

/* ---------- Utilità ---------- */

function $(id) { return document.getElementById(id); }

function esc(t) {
  return String(t == null ? "" : t)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function nuovoId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function oggiISO() {
  var d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function inData(iso) { return new Date(iso + "T12:00:00"); }

/* Giorni da oggi a una data (negativo se la data è passata) */
function giorniDaOggi(iso) {
  return Math.round((inData(iso) - inData(oggiISO())) / 86400000);
}

function maiuscola(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

function dataLunga(iso) {
  return maiuscola(inData(iso).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" }));
}

function trovaAmbito(id) {
  return stato.dati.ambiti.find(function (a) { return a.id === id; }) || null;
}
function trovaProgetto(id) {
  return stato.dati.progetti.find(function (p) { return p.id === id; }) || null;
}
function nomeBreve(a) { return a ? (a.breve || a.nome) : ""; }

/* L'icona di un ambito, nel suo colore. Se l'ambito non ha icona, uno spazio vuoto. */
function iconaAmbito(a) {
  if (!a || !a.icona) return '<span aria-hidden="true"></span>';
  return '<svg class="icona-ambito" style="color:' + esc(a.colore) + '" role="img" aria-label="' + esc(a.nome) + '">' +
    '<title>' + esc(a.nome) + '</title><use href="#ambito-' + esc(a.icona) + '"/></svg>';
}

/* Le etichette del tipo (senza le modifiche del singolo progetto) */
function etichetteDelTipo(tipo) {
  var t = (tipo || "").trim().toLowerCase();
  var trovato = (stato.dati.tipi || []).find(function (x) { return x.nome.toLowerCase() === t; });
  return trovato ? trovato.etichette : ETICHETTE_GENERICHE;
}

/* Le etichette che valgono per questo progetto */
function etichetteDi(p) {
  var base = etichetteDelTipo(p.tipo);
  var proprie = p.etichette || [];
  return FASI.map(function (f, i) { return (proprie[i] || "").trim() || base[i]; });
}

function etichettaFase(p) {
  return etichetteDi(p)[Math.max(0, FASI.indexOf(p.fase))];
}

/* Cambia fase. Il passaggio a frutto finisce da solo nelle «Orme». */
function cambiaFase(p, nuova) {
  var vecchia = p.fase;
  p.fase = nuova;
  if (nuova === "frutto" && vecchia !== "frutto") {
    stato.dati.nati.push({ id: nuovoId(), titolo: p.nome, data: oggiISO(), progetto: p.id });
  } else if (nuova !== vecchia) {
    // Un'orma della crescita. Se cambia più volte nello stesso giorno, conta l'ultima.
    stato.dati.orme = stato.dati.orme.filter(function (o) { return !(o.progetto === p.id && o.data === oggiISO()); });
    stato.dati.orme.push({ id: nuovoId(), progetto: p.id, fase: nuova, data: oggiISO() });
    // Si tengono solo le orme degli ultimi mesi: bastano per la Home
    stato.dati.orme = stato.dati.orme.filter(function (o) { return -giorniDaOggi(o.data) <= 120; });
  }
}

/* Come si dice, in poche parole, che un progetto è passato a una fase */
var ARRIVO_FASE = { seme: "è tornato il seme", germoglio: "è spuntato il germoglio", fusto: "è cresciuto il fusto", fiore: "è arrivato il fiore", frutto: "è arrivato il frutto" };

function toccatoOra(p) { p.ultimaAttivita = oggiISO(); }

/* L'ultima attività di un progetto: la più recente fra
   quella segnata qui nella pagina e le date di modifica delle sue cartelle sul Mac. */
function attivitaDelPuntatore(x) {
  if (x.tipo === "mac") return stato.attivita[x.indirizzo];
  if (x.tipo === "cartella") return stato.attivita["cartella:" + x.id];
  return null;
}

function ultimaAttivitaDi(p) {
  var ultima = p.ultimaAttivita || "";
  (p.puntatori || []).forEach(function (x) {
    var a = attivitaDelPuntatore(x);
    if (a && a.ultima && a.ultima.slice(0, 10) > ultima) ultima = a.ultima.slice(0, 10);
  });
  return ultima;
}

/* Come sta un progetto, con le stagioni: cresce (cambiato nell'ultima settimana),
   tranquillo, a riposo (più di un mese senza cambiamenti). Riposare va bene: basta
   toccarlo, anche solo una nota, e torna come prima. Un progetto appena finito fa festa per un giorno. */
var GIORNI_CRESCE = 7, GIORNI_RIPOSO = 30;
function statoDelProgetto(p) {
  if (p.fase === "frutto") {
    var oggi = oggiISO();
    return stato.dati.nati.some(function (n) { return n.progetto === p.id && n.data === oggi; }) ? "festa" : "frutto";
  }
  var ultima = ultimaAttivitaDi(p) || p.creato;
  if (!ultima) return "tranquillo";
  var g = -giorniDaOggi(ultima);
  if (g <= GIORNI_CRESCE) return "cresce";
  if (g > GIORNI_RIPOSO) return "riposo";
  return "tranquillo";
}

function testoToccato(iso) {
  if (!iso) return "";
  var g = -giorniDaOggi(iso);
  if (g <= 0) return "aggiornato oggi";
  if (g === 1) return "aggiornato ieri";
  if (g < 7) return "aggiornato " + g + " giorni fa";
  // Senza rimprovero: si dice solo quando è stata l'ultima volta
  return "ultima volta " + testoTempoFa(iso);
}

function testoTempoFa(iso) {
  var g = -giorniDaOggi(iso);
  if (g <= 0) return "oggi";
  if (g === 1) return "ieri";
  if (g < 14) return g + " giorni fa";
  if (g < 60) return Math.floor(g / 7) + " settimane fa";
  return Math.floor(g / 30) + " mesi fa";
}

/* ---------- Caricare e salvare ---------- */

/* L'avviso in cima. «tipo» dice di che avviso si tratta: un salvataggio
   riuscito toglie solo gli avvisi di errore, non quello con «Annulla». */
var tempoAvviso = null;
function mostraAvviso(testo, bottone, azione, tipo, secondi) {
  var box = $("avviso");
  clearTimeout(tempoAvviso);
  var errore = !tipo || tipo === "errore";
  // Gli errori restano finché non si risolvono; gli altri avvisi si chiudono con la ×
  box.innerHTML = esc(testo) + (bottone ? ' <button type="button" class="pulsante">' + esc(bottone) + "</button>" : "") +
    (errore ? "" : '<button type="button" class="chiudi-avviso" aria-label="chiudi" title="chiudi">×</button>');
  box.setAttribute("data-tipo", tipo || "errore");
  box.hidden = false;
  if (bottone) box.querySelector(".pulsante").onclick = azione;
  if (!errore) box.querySelector(".chiudi-avviso").onclick = nascondiAvviso;
  if (secondi) tempoAvviso = setTimeout(nascondiAvviso, secondi * 1000);
}
function nascondiAvviso() { clearTimeout(tempoAvviso); $("avviso").hidden = true; }
function nascondiErrori() { if ($("avviso").getAttribute("data-tipo") === "errore") nascondiAvviso(); }

/* ---------- Dove stanno i dati ----------
   Pando funziona in due modi. Sul Mac, con il suo programma dietro: i dati stanno in un file.
   Da solo, come pagina web: i dati stanno nella memoria del browser, solo su questo computer.
   La pagina è la stessa; cambia solo dove legge e dove salva. */
var sulMac = false; // vero anche su Linux: vuol dire «c'è il programma di Pando dietro»
/* Le parole che cambiano da un computer all'altro. Il programma dice su quale sistema gira. */
var suLinux = false;
var PAROLE_MAC = { il: "il Mac", sul: "sul Mac", dal: "dal Mac", questo: "questo Mac", del: "del Mac", mostra: "mostra nel Finder", percorso: "/Users/..." };
var PAROLE_LINUX = { il: "il computer", sul: "sul computer", dal: "dal computer", questo: "questo computer", del: "del computer", mostra: "mostra nella cartella", percorso: "/home/..." };
var parole = PAROLE_MAC;
var CHIAVE_DATI = "pando-dati";
var CHIAVE_PRIMA = "pando-dati-prima"; // il salvataggio precedente, per sicurezza

/* All'avvio chiede al programma del Mac se c'è. Se non risponde, Pando lavora nel browser. */
function scopriModo() {
  return fetch("/api/stato", { cache: "no-store" })
    .then(function (r) {
      var tipo = r.headers.get("Content-Type") || "";
      return r.ok && tipo.indexOf("application/json") === 0 ? r.json() : null;
    })
    .then(function (j) {
      sulMac = !!(j && "avvioAutomatico" in j);
      suLinux = sulMac && j.sistema === "linux";
      parole = suLinux ? PAROLE_LINUX : PAROLE_MAC;
    })
    .catch(function () { sulMac = false; })
    .then(function () {
      document.documentElement.classList.toggle("nel-browser", !sulMac);
      if (!sulMac) {
        document.title = "Pando Wood Wide Web"; // per ora un nome suo, accanto al Pando del Mac
        preparaApp();
      }
    });
}

/* ---------- Pando come app ----------
   Nel browser Pando si può installare: si apre in una finestra sua e funziona senza internet. */
var invitoInstallazione = null; // Chrome ed Edge lo offrono; Safari e Firefox no

function preparaApp() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () { /* senza, Pando va lo stesso, ma solo con internet */ });
  }
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); // niente fascia del browser: si installa dalle Impostazioni, se vuoi
    invitoInstallazione = e;
  });
  window.addEventListener("appinstalled", function () {
    invitoInstallazione = null;
    chiediDiTenereIDati(); // da installato, il browser lo concede più volentieri
  });
}

/* Una volta sola, dal giorno dopo il primo uso: l'invito a installare Pando.
   Solo dove si può e se non è già installato; mai sopra un altro avviso. */
var CHIAVE_PRIMO_USO = "pando-primo-uso", CHIAVE_INVITO_APP = "pando-invito-app";
function invitaAInstallare() {
  if (sulMac || installato()) return;
  var oggi = oggiISO();
  try {
    if (localStorage.getItem(CHIAVE_INVITO_APP)) return;
    var primo = localStorage.getItem(CHIAVE_PRIMO_USO);
    if (!primo) { localStorage.setItem(CHIAVE_PRIMO_USO, oggi); return; }
    if (primo >= oggi) return;
  } catch (e) { return; }
  if (!$("avviso").hidden || $("finestra").open) return;
  var ua = navigator.userAgent;
  var ipad = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var safari = /Safari/.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox|FxiOS|CriOS|EdgiOS/.test(ua);
  if (invitoInstallazione) {
    mostraAvviso("Puoi installare Pando come un'app: si apre in una finestra sua, funziona anche senza internet e il browser tiene i tuoi dati più volentieri.", "Installa", function () {
      var invito = invitoInstallazione;
      nascondiAvviso();
      if (!invito) return;
      invito.prompt();
      invito.userChoice.then(function (scelta) { if (scelta.outcome === "accepted") invitoInstallazione = null; }).catch(function () {});
    }, "info");
  } else if (ipad) {
    mostraAvviso("Puoi mettere Pando nella schermata Home, come un'app: tocca il tasto Condividi, poi «Aggiungi alla schermata Home».", null, null, "info");
  } else if (safari) {
    mostraAvviso("Puoi installare Pando come un'app: si apre in una finestra sua e il browser tiene i tuoi dati più volentieri. In Safari: menu File, poi «Aggiungi al Dock».", null, null, "info");
  } else {
    return; // qui non si può installare (Firefox), oppure il browser non lo offre: niente invito
  }
  try { localStorage.setItem(CHIAVE_INVITO_APP, oggi); } catch (e) { /* va bene lo stesso */ }
}

function installato() {
  return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
}

function sezioneApp() {
  var testo;
  if (installato()) {
    testo = '<p class="aiuto" style="margin-top:4px">Pando è installato come app su questo computer. Si apre anche senza internet.</p>' +
      '<p class="aiuto" style="margin:0 0 6px">Chrome ed Edge possono anche aprirlo quando accendi il computer: lo scegli nelle opzioni dell\'app, nella pagina chrome://apps o edge://apps.</p>';
  } else {
    testo = '<p class="aiuto" style="margin-top:4px">Puoi installare Pando come un\'app: si apre in una finestra sua, dal Dock o dal menu Start, e funziona anche senza internet. Così il browser tiene i tuoi dati più volentieri.</p>' +
      (invitoInstallazione
        ? '<p style="margin:0 0 6px"><button type="button" class="link" id="installa">Installa Pando come app</button></p>'
        : '<p class="aiuto" style="margin:0 0 6px">In Safari sul Mac: menu File, «Aggiungi al Dock». Su iPad e iPhone: il tasto Condividi, poi «Aggiungi alla schermata Home». In Chrome ed Edge: l\'icona di installazione nella barra dell\'indirizzo.</p>');
  }
  return '<h3 style="font-size:17px;margin-top:18px">Pando come app</h3>' + testo;
}

function prendiDati() {
  if (sulMac) {
    return fetch("/api/dati", { cache: "no-store" }).then(function (r) {
      if (!r.ok) return r.json().then(function (e) { throw new Error(e.errore || r.status); });
      return r.json();
    });
  }
  return new Promise(function (ok) {
    var testo = localStorage.getItem(CHIAVE_DATI);
    if (testo === null) { ok(null); return; }
    try { ok(JSON.parse(testo)); return; } catch (e) { /* si prova la copia di prima */ }
    var prima = localStorage.getItem(CHIAVE_PRIMA);
    var d;
    try { d = JSON.parse(prima); } catch (e) { d = null; }
    // Se anche la copia è rovinata non si riparte da zero: i dati vecchi restano lì, intatti
    if (!d) throw new Error("i dati salvati nel browser sono rovinati");
    ok(d);
  }).then(function (d) {
    if (d) return d;
    // La prima volta: gli ambiti di partenza
    return fetch("partenza-esempio.json", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .catch(function () { return {}; })
      .then(function (p) {
        // Per ora i soli ambiti proposti: alla prima apertura ognuno sceglie i suoi
        var nuovi = { versione: 1, rev: 0, ambiti: ambitiProposti(p.ambiti),
          progetti: [], scadenze: [], nati: [], idee: [] };
        if (Array.isArray(p.tipi)) nuovi.tipi = p.tipi;
        localStorage.setItem(CHIAVE_DATI, JSON.stringify(nuovi));
        try { localStorage.setItem(CHIAVE_SCELTA_AMBITI, "da fare"); } catch (e) { /* va bene lo stesso */ }
        return nuovi;
      });
  });
}

/* Il numero di revisione dei dati salvati nel browser (null se non si legge) */
function revNelBrowser() {
  try {
    var testo = localStorage.getItem(CHIAVE_DATI);
    return testo === null ? null : JSON.parse(testo).rev;
  } catch (e) { return null; }
}

function carica() {
  prendiDati()
    .then(function (d) {
      stato.dati = d;
      stato.bloccato = false;
      ["ambiti", "progetti", "scadenze", "nati", "idee", "orme"].forEach(function (k) {
        if (!Array.isArray(d[k])) d[k] = [];
      });
      // Gli ambiti di partenza ricevono la loro icona, se non ne hanno già scelta una
      var iconePartenza = { a1: "scuola", a2: "podcast", a3: "musica", a4: "app" };
      d.ambiti.forEach(function (a) {
        if (a.icona === undefined && iconePartenza[a.id]) a.icona = iconePartenza[a.id];
      });
      if (!Array.isArray(d.tipi)) d.tipi = JSON.parse(JSON.stringify(TIPI_PREDEFINITI));
      // «Ruggine» era quasi rosso: dal 2026-12-05 al suo posto c'è «erica»
      var ricolorati = d.ambiti.filter(function (a) { return a.colore === "#a0522d"; });
      ricolorati.forEach(function (a) { a.colore = "#6e6496"; });
      nascondiErrori();
      applicaTestoGrande();
      applicaTavolozza();
      disegna();
      if (sulMac) { caricaAttivita(); completaDallaPartenza(d); }
      if (ricolorati.length) salva();
      chiediDiTenereIDati();
      if (serveSceltaAmbiti(d)) sceltaAmbiti(benvenuto);
      else benvenuto();
      if (!sulMac) setTimeout(invitaAInstallare, 3000); // Chrome ed Edge offrono l'installazione poco dopo l'apertura
      if (!sulMac) {
        cennoScadenze();
        ricordaLaCopia();
        copiaAutomatica(false).then(function (esito) { if (esito === "permesso") avvisoPermessi(); });
        leggiCartelleScelte().then(function (inAttesa) { if (inAttesa) avvisoPermessi(); });
      }
      if (location.hash === "#copia") {
        history.replaceState(null, "", location.pathname);
        finestraImpostazioni();
      }
    })
    .catch(function (e) {
      mostraAvviso(sulMac
        ? "Non riesco a leggere i dati di Pando (" + e.message + "). Il programma è acceso?"
        : "Non riesco a leggere i dati di Pando in questo browser (" + e.message + ").", "Riprova", carica);
    });
}

/* Salva tutto il file. Se un salvataggio è già in corso, si mette in coda. */
function salva() {
  if (stato.bloccato) return;
  if (!sulMac) { salvaNelBrowser(); return; }
  if (stato.inSalvataggio) { stato.daSalvare = true; return; }
  stato.inSalvataggio = true;
  stato.daSalvare = false;
  fetch("/api/dati", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(stato.dati)
  })
    .then(function (r) {
      return r.json().then(function (j) { return { r: r, j: j }; });
    })
    .then(function (x) {
      stato.inSalvataggio = false;
      if (x.r.ok) {
        stato.dati.rev = x.j.rev;
        nascondiErrori();
        caricaAttivita(); // se è stato aggiunto un puntatore, si legge subito la sua data
        if (stato.daSalvare) salva();
      } else if (x.r.status === 409) {
        stato.bloccato = true;
        mostraAvviso("Nel frattempo i dati sono cambiati (in un'altra finestra o da un promemoria). Ricarico per non sovrascriverli: l'ultima modifica fatta qui va rifatta.", "Ricarica", carica);
      } else {
        mostraAvviso("Non sono riuscito a salvare (" + (x.j.errore || x.r.status) + "). Le modifiche sono ancora qui nella pagina.", "Riprova", salva);
      }
    })
    .catch(function () {
      stato.inSalvataggio = false;
      mostraAvviso("Non sono riuscito a salvare: il programma di Pando sembra spento. Le modifiche sono ancora qui nella pagina.", "Riprova", salva);
    });
}

/* Nel browser il salvataggio è immediato. Prima si guarda che un'altra finestra
   non abbia cambiato i dati nel frattempo; poi si tiene da parte il salvataggio di prima. */
function salvaNelBrowser() {
  var d = stato.dati;
  try {
    var attuale = localStorage.getItem(CHIAVE_DATI);
    var revAttuale = revNelBrowser(); // null se i dati salvati sono rovinati: allora si riscrivono
    if (attuale !== null && revAttuale !== null && revAttuale !== d.rev) {
      stato.bloccato = true;
      mostraAvviso("Nel frattempo i dati sono cambiati in un'altra finestra. Ricarico per non sovrascriverli: l'ultima modifica fatta qui va rifatta.", "Ricarica", carica);
      return;
    }
    var rev = (parseInt(d.rev, 10) || 0) + 1;
    var testo = JSON.stringify(Object.assign({}, d, { rev: rev }));
    if (revAttuale !== null) localStorage.setItem(CHIAVE_PRIMA, attuale);
    localStorage.setItem(CHIAVE_DATI, testo);
    if (localStorage.getItem(CHIAVE_DATI) !== testo) throw new Error("il browser non ha tenuto i dati");
    d.rev = rev;
    nascondiErrori();
    copiaAutomatica(false);
  } catch (e) {
    mostraAvviso("Non sono riuscito a salvare nel browser (" + e.message + "). Le modifiche sono ancora qui nella pagina.", "Riprova", salva);
  }
}

/* Chiede al programma le date di modifica delle cartelle dei progetti.
   Se sono cambiate ridisegna, ma non mentre stai scrivendo. */
function caricaAttivita() {
  if (!sulMac) return; // nel browser Pando non guarda le cartelle
  fetch("/api/attivita", { cache: "no-store" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) {
      if (!j || JSON.stringify(j) === JSON.stringify(stato.attivita)) return;
      stato.attivita = j;
      if ($("finestra").open) return;
      var attivo = document.activeElement;
      if (attivo && (attivo.tagName === "INPUT" || attivo.tagName === "TEXTAREA")) return;
      disegna();
    })
    .catch(function () {});
}

/* ---------- Disegno della pagina ---------- */

function disegna() {
  if (!stato.dati) return;
  $("oggi").textContent = dataLunga(oggiISO());
  disegnaSemeDelGiorno();
  // Quale pagina mostrare: la casa o la scheda di un progetto
  var m = location.hash.match(/^#progetto\/(.+)$/);
  var p = m ? trovaProgetto(decodeURIComponent(m[1])) : null;
  var guida = location.hash === "#guida";
  $("vista-casa").hidden = !!p || guida;
  $("vista-progetto").hidden = !p;
  $("vista-guida").hidden = !guida;
  var ricordato = leggiFocus();
  if (ricordato !== null) stato.focus = ricordato; // a mezzanotte la scrivania torna a tutto
  focusValido();
  disegnaBosco();
  disegnaFascia();
  if (guida) {
    $("fascia-focus").hidden = true;
    $("tavola").querySelectorAll(".sbiadito").forEach(function (g) { g.classList.remove("sbiadito"); });
    disegnaGuida();
    return;
  }
  if (p) {
    $("fascia-focus").hidden = true;
    $("tavola").querySelectorAll(".sbiadito").forEach(function (g) { g.classList.remove("sbiadito"); });
    disegnaSchedaProgetto(p);
    return;
  }
  sfumaBosco();
  disegnaLegenda();
  disegnaOggi();
  disegnaProgetti();
  disegnaScadenze();
  disegnaNati();
  disegnaSemi();
}

/* Il bosco in testa alla pagina: un albero per progetto, in ordine di nascita.
   Si ridisegna solo quando cambia qualcosa che si vede (nome, fase, colore). */
var firmaBosco = null;
function disegnaBosco() {
  var alberi = stato.dati.progetti.slice().sort(function (a, b) {
    var x = a.creato || "", y = b.creato || "";
    return x !== y ? (x < y ? -1 : 1) : (a.id < b.id ? -1 : 1);
  }).map(function (p) {
    var a = trovaAmbito(p.ambito);
    return { id: p.id, nome: p.nome, fase: p.fase, colore: a ? a.colore : "", testo: etichettaFase(p), stato: statoDelProgetto(p) };
  });
  // Sul telefono la scritta sotto il bosco sta fuori dal disegno, così si legge
  var stretto = window.innerWidth < 760;
  var firma = JSON.stringify([alberi, stretto]);
  if (firma === firmaBosco) return;
  firmaBosco = firma;
  var svg = $("tavola");
  // Senza progetti il cielo vuoto non serve: la tavola è più bassa
  disegnaBoscoVivo(svg, alberi, { larghezza: 1280, altezza: alberi.length ? 250 : 200, carattere: "Didot, serif", dimensioneDidascalia: 24, senzaDidascalia: stretto });
  $("didascalia-bosco").textContent = stretto ? didascaliaBosco(alberi.length) : "";
  $("didascalia-bosco").hidden = !stretto;
  svg.querySelectorAll(".albero").forEach(function (g) {
    var apri = function () { apriProgetto(g.getAttribute("data-id")); };
    g.addEventListener("click", apri);
    g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); apri(); } });
  });
}

/* Le tue foreste: sotto il bosco, un nome per ambito nel suo colore, come le didascalie
   di una tavola. Dopo gli ambiti, il tipo di lavoro: creare e sistemare.
   Un clic sceglie cosa tenere in vista, un secondo clic torna a tutto. */
function disegnaLegenda() {
  var voci = stato.dati.ambiti.map(function (a) { return ["ambito:" + a.id, nomeBreve(a), a.colore]; });
  var tipi = [["creare", "cose da creare"], ["sistemare", "cose da sistemare"]];
  var bottone = function (f) {
    return '<button type="button" class="voce-legenda' + (f[2] ? "" : " tipo-lavoro") + '" data-f="' + esc(f[0]) + '" aria-pressed="' + (f[0] === stato.focus) + '"' +
      ' title="' + (f[0] === stato.focus ? "clicca di nuovo per vedere tutto" : "clicca per vedere solo questo") + '"' +
      (f[2] ? ' style="--colore:' + esc(f[2]) + '"><span class="pallino" aria-hidden="true"></span>' : ">") + esc(f[1]) + "</button>";
  };
  $("legenda").innerHTML = (voci.length ? '<span class="fig" aria-hidden="true">I tuoi ambiti:</span>' + voci.map(bottone).join("") +
    '<span class="stacco-legenda" aria-hidden="true"></span>' : "") + tipi.map(bottone).join("");
  $("legenda").querySelectorAll(".voce-legenda").forEach(function (b) {
    b.onclick = function () {
      var f = b.getAttribute("data-f");
      scegliFocus(stato.focus === f ? "tutto" : f);
    };
  });
}

/* ---------- Oggi: fino a tre cose scelte da te, solo per oggi ---------- */

/* I posti di oggi. Se sono di un altro giorno non valgono più: si riparte vuoti, senza ricordare niente. */
function postiDiOggi() {
  var o = stato.dati.oggi;
  if (!o || o.data !== oggiISO() || !Array.isArray(o.posti)) return [];
  return o.posti.filter(function (x) { return descriviPosto(x); }).slice(0, POSTI_OGGI);
}

function salvaPosti(posti) {
  stato.dati.oggi = { data: oggiISO(), posti: posti };
  salva();
  disegna();
}

function stessoPosto(a, b) { return a && b && a.tipo === b.tipo && a.id === b.id; }

function testoGiorni(iso) {
  var g = giorniDaOggi(iso);
  if (g > 1) return "tra " + g + " giorni";
  if (g === 1) return "domani";
  if (g === 0) return "oggi";
  return "già passata";
}

/* Cosa mostrare in un posto: un progetto, un ambito intero o una scadenza. Null se non esiste più. */
function descriviPosto(x) {
  if (!x) return null;
  if (x.tipo === "progetto") {
    var p = trovaProgetto(x.id);
    if (!p) return null;
    var a = trovaAmbito(p.ambito);
    return {
      icona: '<svg class="ic icona-posto" aria-hidden="true"><use href="#' + esc(p.fase) + '"/></svg>',
      titolo: p.nome, sotto: (a ? nomeBreve(a) + " · " : "") + etichettaFase(p),
      riga: p.prossimoPasso ? "→ " + p.prossimoPasso : "", colore: a ? a.colore : ""
    };
  }
  if (x.tipo === "ambito") {
    var am = trovaAmbito(x.id);
    if (!am) return null;
    var suoi = stato.dati.progetti.filter(function (q) { return q.ambito === am.id && q.fase !== "frutto"; }).sort(perNome);
    var vicina = scadenzeAperte().filter(function (sc) { return sc.ambito === am.id && giorniDaOggi(sc.data) >= 0; })[0];
    return {
      icona: am.icona ? iconaAmbito(am).replace('class="icona-ambito"', 'class="icona-ambito icona-posto"') : "",
      titolo: am.nome,
      sotto: suoi.length ? suoi.slice(0, 3).map(function (q) { return q.nome; }).join(", ") + (suoi.length > 3 ? "…" : "") : "nessun progetto in crescita",
      riga: vicina ? vicina.titolo + ", " + testoGiorni(vicina.data) : "", colore: am.colore
    };
  }
  if (x.tipo === "scadenza") {
    var sc = stato.dati.scadenze.find(function (y) { return y.id === x.id; });
    if (!sc || sc.fatta) return null;
    var as = trovaAmbito(sc.ambito), pc = sc.progetto ? trovaProgetto(sc.progetto) : null;
    return {
      icona: as && as.icona ? iconaAmbito(as).replace('class="icona-ambito"', 'class="icona-ambito icona-posto"') : "",
      titolo: sc.titolo, sotto: maiuscola(testoGiorni(sc.data)) + (as ? " · " + nomeBreve(as) : ""),
      riga: pc ? "per «" + pc.nome + "»" : "", colore: as ? as.colore : ""
    };
  }
  return null;
}

function disegnaOggi() {
  var d = stato.dati;
  var posti = postiDiOggi();
  // Pando vuoto: al posto di Oggi, da dove cominciare. Oggi torna quando c'è qualcosa da scegliere.
  var vuoto = !d.progetti.length && !d.idee.length && !d.scadenze.length;
  var daScegliere = posti.length || d.progetti.some(function (p) { return p.fase !== "frutto"; }) || scadenzeAperte().length;
  $("primo-passo").hidden = !vuoto;
  $("sezione-oggi").hidden = vuoto || !daScegliere;
  var box = $("posti");
  var html = posti.map(function (x, i) {
    var d = descriviPosto(x);
    var attivo = inFocus() && focusDelPosto(x) === stato.focus;
    return '<article class="posto' + (attivo ? " attivo" : "") + '"' + (d.colore ? ' style="--colore:' + esc(d.colore) + '"' : "") + ">" +
      '<button type="button" class="togli-posto" data-togli="' + i + '" aria-label="Libera il posto di «' + esc(d.titolo) + '»" title="Libera questo posto">×</button>' +
      d.icona + "<h3>" + esc(d.titolo) + "</h3>" +
      '<p class="sotto-posto">' + esc(d.sotto) + "</p>" +
      (d.riga ? '<p class="riga-posto">' + esc(d.riga) + "</p>" : "") +
      (attivo ? '<span class="entra ci-sei">ci sei</span>' : '<button type="button" class="link entra" data-entra="' + i + '">entra →</button>') + "</article>";
  }).join("");
  if (posti.length < POSTI_OGGI) {
    html += '<button type="button" class="posto posto-libero" id="scegli-posto"><span>+ scegli</span><small>' +
      (posti.length ? "un altro posto libero" : "un progetto, un ambito o una scadenza") + "</small></button>";
  }
  box.innerHTML = html;
  box.querySelectorAll("[data-togli]").forEach(function (b) {
    b.onclick = function () {
      var nuovi = posti.slice();
      nuovi.splice(+b.getAttribute("data-togli"), 1);
      salvaPosti(nuovi);
    };
  });
  box.querySelectorAll("[data-entra]").forEach(function (b) {
    b.onclick = function () { entraNelPosto(posti[+b.getAttribute("data-entra")]); };
  });
  if ($("scegli-posto")) $("scegli-posto").onclick = function () { apriScelta(posti); };
}

/* «entra»: la Home diventa la scrivania di quel posto.
   Per una scadenza, la scrivania è il suo progetto, o il suo ambito. */
function focusDelPosto(x) {
  if (x.tipo === "scadenza") {
    var sc = stato.dati.scadenze.find(function (y) { return y.id === x.id; });
    if (sc && sc.progetto && trovaProgetto(sc.progetto)) return "progetto:" + sc.progetto;
    return sc && sc.ambito ? "ambito:" + sc.ambito : "tutto";
  }
  return x.tipo + ":" + x.id;
}
function entraNelPosto(x) { scegliFocus(focusDelPosto(x)); }

function apriScelta(posti) {
  var box = $("scelta-posto");
  var gia = function (tipo, id) { return posti.some(function (x) { return stessoPosto(x, { tipo: tipo, id: id }); }); };
  var opzione = function (tipo, id, dentro, colore) {
    return '<button type="button" class="opzione-posto" data-tipo="' + tipo + '" data-id="' + esc(id) + '"' +
      (colore ? ' style="--colore:' + esc(colore) + '"' : "") + ">" + dentro + "</button>";
  };
  var progetti = stato.dati.progetti.filter(function (p) { return p.fase !== "frutto" && !gia("progetto", p.id); }).sort(perNome);
  var ambiti = stato.dati.ambiti.filter(function (a) { return !gia("ambito", a.id); });
  var scadenze = scadenzeAperte().filter(function (sc) { var g = giorniDaOggi(sc.data); return g >= 0 && g <= 30 && !gia("scadenza", sc.id); }).slice(0, 6);
  var gruppo = function (titolo, voci) {
    return voci.length ? '<div class="gruppo-scelta"><p class="titolo-scelta">' + titolo + '</p><div class="opzioni-posto">' + voci.join("") + "</div></div>" : "";
  };
  var html = gruppo("Un progetto", progetti.map(function (p) {
      return opzione("progetto", p.id, '<svg class="ic piccola" aria-hidden="true"><use href="#' + esc(p.fase) + '"/></svg>' + esc(p.nome));
    })) +
    gruppo("Un ambito, con tutto quello che contiene", ambiti.map(function (a) {
      return opzione("ambito", a.id, '<span class="pallino" aria-hidden="true"></span>' + esc(a.nome), a.colore);
    })) +
    gruppo("Una scadenza vicina", scadenze.map(function (sc) {
      return opzione("scadenza", sc.id, esc(sc.titolo) + ' <span class="quando-scelta">' + esc(testoGiorni(sc.data)) + "</span>");
    }));
  box.innerHTML = (html || '<p class="vuoto">Non c\'è ancora niente da scegliere: aggiungi un progetto o un ambito.</p>') +
    '<button type="button" class="link piccolo" id="chiudi-scelta">chiudi</button>';
  box.hidden = false;
  box.querySelectorAll(".opzione-posto").forEach(function (b) {
    b.onclick = function () {
      box.hidden = true;
      salvaPosti(posti.concat([{ tipo: b.getAttribute("data-tipo"), id: b.getAttribute("data-id") }]).slice(0, POSTI_OGGI));
    };
  });
  $("chiudi-scelta").onclick = function () { box.hidden = true; $("scegli-posto").focus(); };
  var primo = box.querySelector(".opzione-posto");
  if (primo) primo.focus({ preventScroll: true }); // la pagina resta dov'è
}

/* ---------- Focus: la scrivania temporanea dedicata a un solo tema ---------- */

/* Il focus vale solo per oggi: lo stesso giorno, riaprendo Pando, si ritrova la scrivania. */
function leggiFocus() {
  try {
    var f = JSON.parse(localStorage.getItem("pando-focus") || "null");
    return f && f.data === oggiISO() && typeof f.focus === "string" ? f.focus : "tutto";
  } catch (e) { return null; } // senza memoria nel browser, vale quello della pagina
}
function ricordaFocus() {
  try { localStorage.setItem("pando-focus", JSON.stringify({ data: oggiISO(), focus: stato.focus })); } catch (e) { /* vale per ora */ }
}

/* Un focus su un ambito o un progetto che non c'è più torna a tutto */
function focusValido() {
  var f = stato.focus;
  if (f === "tutto" || f === "creare" || f === "sistemare") return;
  if (f.indexOf("ambito:") === 0 && trovaAmbito(f.slice(7))) return;
  if (f.indexOf("progetto:") === 0 && trovaProgetto(f.slice(9))) return;
  stato.focus = "tutto";
}

function scegliFocus(f) {
  var prima = stato.focus;
  stato.focus = f;
  ricordaFocus();
  if (location.hash) { tornaACasa(); return; } // disegna() arriva con il cambio di pagina
  disegna();
  if (prima !== f) window.scrollTo({ top: 0, behavior: "smooth" });
}

function inFocus() { return stato.focus !== "tutto"; }

/* L'ambito da proporre in un modulo nuovo: quello della scrivania, se c'è */
function ambitoDelFocus() {
  var f = stato.focus;
  if (f.indexOf("ambito:") === 0) return f.slice(7);
  if (f.indexOf("progetto:") === 0) { var p = trovaProgetto(f.slice(9)); return p ? p.ambito || "" : ""; }
  return "";
}

function nomeDelFocus() {
  var f = stato.focus;
  if (f.indexOf("ambito:") === 0) { var a = trovaAmbito(f.slice(7)); return a ? a.nome : ""; }
  if (f.indexOf("progetto:") === 0) { var p = trovaProgetto(f.slice(9)); return p ? p.nome : ""; }
  return f === "tutto" ? "" : f;
}
function coloreDelFocus() {
  var f = stato.focus, a = null;
  if (f.indexOf("ambito:") === 0) a = trovaAmbito(f.slice(7));
  if (f.indexOf("progetto:") === 0) { var p = trovaProgetto(f.slice(9)); a = p ? trovaAmbito(p.ambito) : null; }
  return a ? a.colore : "";
}

function progettoNelFocus(p) {
  var f = stato.focus;
  if (!p) return false;
  if (f === "tutto") return true;
  if (f === "creare" || f === "sistemare") return (p.voglia || []).indexOf(f) > -1;
  if (f.indexOf("ambito:") === 0) return p.ambito === f.slice(7);
  return p.id === f.slice(9);
}
function scadenzaNelFocus(sc) {
  var f = stato.focus;
  if (f === "tutto") return true;
  var p = sc.progetto ? trovaProgetto(sc.progetto) : null;
  if (f.indexOf("ambito:") === 0) return sc.ambito === f.slice(7) || (!!p && p.ambito === f.slice(7));
  return progettoNelFocus(p);
}
function natoNelFocus(n) {
  if (stato.focus === "tutto") return true;
  return progettoNelFocus(n.progetto ? trovaProgetto(n.progetto) : null);
}
function semeNelFocus(i) {
  var f = stato.focus;
  if (f === "tutto") return true;
  var p = trovaProgetto(i.progetto || i.daProgetto || "");
  if (f.indexOf("ambito:") === 0) return (i.ambito || (p && p.ambito)) === f.slice(7);
  return progettoNelFocus(p);
}

/* La fascia in alto e i titoli delle sezioni dicono dove sei */
function disegnaFascia() {
  var nome = nomeDelFocus();
  $("fascia-focus").hidden = !inFocus();
  document.body.classList.toggle("in-focus", inFocus());
  $("nome-focus").textContent = nome;
  $("fascia-focus").style.setProperty("--colore", coloreDelFocus() || "var(--accento)");
  document.querySelectorAll(".tema-focus").forEach(function (t) { t.textContent = inFocus() ? " · " + nome.toLowerCase() : ""; });
}

/* Nel bosco, gli alberi fuori dalla scrivania si fanno trasparenti */
function sfumaBosco() {
  $("tavola").querySelectorAll(".albero").forEach(function (g) {
    g.classList.toggle("sbiadito", !progettoNelFocus(trovaProgetto(g.getAttribute("data-id"))));
  });
}

/* Semi: in Focus, i semi della scrivania stanno in vista */
function disegnaSemi() {
  $("zona-semi").hidden = !inFocus();
  if (!inFocus()) return;
  var semi = stato.dati.idee.filter(semeNelFocus).slice().reverse();
  $("semi").innerHTML = semi.length ? semi.map(function (i) {
    return '<li><svg class="ic piccola" aria-hidden="true"><use href="#seme"/></svg><span>' + esc(i.testo) + "</span></li>";
  }).join("") : '<li class="vuoto">Nessuna idea per quello che stai guardando.</li>';
}

function perNome(a, b) { return a.nome.localeCompare(b.nome, "it", { sensitivity: "base" }); }

/* L'ordine dei progetti: per nome, oppure dall'ultimo toccato.
   La scelta resta in questo browser, non nei dati. */
var ORDINI = [["nome", "per nome"], ["recenti", "più recenti"]];
function ordineScelto() {
  try { return localStorage.getItem("pando-ordine") === "recenti" ? "recenti" : "nome"; } catch (e) { return "nome"; }
}
function perRecenti(a, b) {
  var x = ultimaAttivitaDi(a), y = ultimaAttivitaDi(b);
  if (x !== y) return x < y ? 1 : -1;
  return perNome(a, b);
}
function disegnaOrdine(quanti) {
  var zona = $("ordine-progetti");
  zona.hidden = quanti < 2;
  var scelto = ordineScelto();
  zona.innerHTML = "<span>In ordine:</span>" + ORDINI.map(function (o) {
    return '<button type="button" class="link" data-ordine="' + o[0] + '" aria-pressed="' + (o[0] === scelto) + '">' + o[1] + "</button>";
  }).join('<span aria-hidden="true">·</span>');
  zona.querySelectorAll("[data-ordine]").forEach(function (b) {
    b.onclick = function () {
      try { localStorage.setItem("pando-ordine", b.getAttribute("data-ordine")); } catch (e) { /* senza memoria vale per ora */ }
      disegnaProgetti();
    };
  });
}

function disegnaProgetti() {
  var tutti = stato.dati.progetti.slice().sort(ordineScelto() === "recenti" ? perRecenti : perNome);
  var vivi = tutti.filter(function (p) { return p.fase !== "frutto"; });
  var visibili = vivi.filter(progettoNelFocus);
  // Quelli a riposo in fondo, sotto un titoletto: si vedono, ma non stanno davanti
  var aRiposo = visibili.filter(function (p) { return statoDelProgetto(p) === "riposo"; });
  visibili = visibili.filter(function (p) { return aRiposo.indexOf(p) < 0; }).concat(aRiposo);
  var box = $("progetti");
  disegnaOrdine(visibili.length);

  if (!vivi.length) {
    box.innerHTML = '<p class="vuoto">Nessun progetto in crescita. Aggiungine uno quando ti va.</p>';
  } else if (!visibili.length) {
    box.innerHTML = '<p class="vuoto">Nessun progetto in corso per quello che stai guardando.</p>';
  } else {
    box.innerHTML = visibili.map(function (p, i) {
      var a = trovaAmbito(p.ambito);
      var titoletto = aRiposo.length && p === aRiposo[0] ? '<p class="titoletto-riposo">A riposo, per ora</p>' +
        '<p class="riposo-tranquillo">Riposano finché non ti servono. Non devi fare niente.</p>' : "";
      // Solo l'essenziale: la pianta disegnata dice già la fase, il tipo si vede nella scheda.
      // Il nome dell'ambito spiega l'icona a destra, senza doverla ricordare.
      var pezzi = [etichettaFase(p)];
      if (a) pezzi.push(nomeBreve(a).toLowerCase());
      var t = testoToccato(ultimaAttivitaDi(p));
      if (t) pezzi.push(t);
      return titoletto + '<div class="voce-progetto"' + (a ? ' style="--colore-ambito:' + esc(a.colore) + '"' : "") + ">" +
        '<button type="button" class="riga-progetto" data-id="' + esc(p.id) + '">' +
        '<svg class="ic" aria-hidden="true"><use href="#' + esc(p.fase) + '"/></svg>' +
        "<span>" +
        '<span class="titolo-progetto" style="display:block">' + esc(p.nome) + "</span>" +
        '<span class="didascalia" style="display:block">' + esc(pezzi.join(" · ")) + "</span>" +
        "</span>" + iconaAmbito(a) + "</button>" +
        '<div class="passo" data-id="' + esc(p.id) + '">' + rigaPasso(p) + "</div>" +
        '<button type="button" class="link apri-progetto" data-id="' + esc(p.id) + '" aria-label="Apri «' + esc(p.nome) + '»">apri →</button></div>';
    }).join("");
    box.querySelectorAll(".riga-progetto, .apri-progetto").forEach(function (b) {
      b.onclick = function () { apriProgetto(b.getAttribute("data-id")); };
    });
    box.querySelectorAll(".passo").forEach(collegaPasso);
  }

  // I progetti arrivati a frutto: nascosti, raggiungibili con un clic
  var frutti = tutti.filter(function (p) { return p.fase === "frutto" && progettoNelFocus(p); });
  var zona = $("a-frutto");
  if (!frutti.length) { zona.innerHTML = ""; return; }
  zona.innerHTML = '<div class="a-frutto"><button type="button" class="link" id="mostra-frutti">' +
    (stato.mostraFrutti ? "Nascondi i progetti finiti" : "Progetti finiti, a frutto") + "</button>" +
    (stato.mostraFrutti ? "<ul>" + frutti.map(function (p) {
      return '<li><button type="button" class="link" data-id="' + esc(p.id) + '"><svg class="ic piccola"><use href="#frutto"/></svg>' + esc(p.nome) + "</button></li>";
    }).join("") + "</ul>" : "") + "</div>";
  $("mostra-frutti").onclick = function () { stato.mostraFrutti = !stato.mostraFrutti; disegnaProgetti(); };
  zona.querySelectorAll("li button").forEach(function (b) {
    b.onclick = function () { apriProgetto(b.getAttribute("data-id")); };
  });
}

/* Il prossimo passo, sulla pagina principale: si segna «fatto» e si scrive il successivo */
function rigaPasso(p) {
  if (!p.prossimoPasso) return '<button type="button" class="link piccolo" data-passo="nuovo">+ prossimo passo</button>';
  return '<span class="prossimo"><b>Prossimo passo:</b> ' + esc(p.prossimoPasso) + "</span>" +
    '<button type="button" class="fatto" data-passo="fatto" title="Segna questo passo come fatto e scrivi il prossimo">fatto</button>';
}

function collegaPasso(zona) {
  var p = trovaProgetto(zona.getAttribute("data-id"));
  var b = zona.querySelector("[data-passo]");
  if (!p || !b) return;
  b.onclick = function () {
    var fatto = b.getAttribute("data-passo") === "fatto";
    zona.innerHTML =
      '<label class="scrivi-passo"><span>' + (fatto ? "Fatto. Il prossimo passo?" : "Il prossimo passo?") + "</span>" +
      '<input type="text" placeholder="una riga, se c\'è"></label>' +
      '<button type="button" class="pulsante principale" data-azione="salva">Salva</button>' +
      '<button type="button" class="pulsante" data-azione="annulla">Annulla</button>';
    var campo = zona.querySelector("input");
    campo.focus();
    function conferma() {
      p.prossimoPasso = campo.value.trim();
      toccatoOra(p); salva(); disegna();
    }
    function rinuncia() { zona.innerHTML = rigaPasso(p); collegaPasso(zona); }
    zona.querySelector('[data-azione="salva"]').onclick = conferma;
    zona.querySelector('[data-azione="annulla"]').onclick = rinuncia;
    campo.onkeydown = function (e) {
      if (e.key === "Enter") { e.preventDefault(); conferma(); }
      if (e.key === "Escape") { e.preventDefault(); rinuncia(); }
    };
  };
}

function apriProgetto(id) { location.hash = "#progetto/" + encodeURIComponent(id); }
function tornaACasa() { location.hash = ""; }

function scadenzeAperte() {
  return stato.dati.scadenze
    .filter(function (s) { return !s.fatta; })
    .sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : 0; });
}

function rigaScadenza(s) {
  var g = giorniDaOggi(s.data);
  var giorni;
  if (g > 1) giorni = '<span class="numero-giorni">' + g + '</span><span class="parola-giorni">giorni</span>';
  else if (g === 1) giorni = '<span class="numero-giorni">1</span><span class="parola-giorni">giorno</span>';
  else if (g === 0) giorni = '<span class="numero-giorni" style="font-size:22px">oggi</span>';
  else giorni = '<span class="parola-giorni">già passata</span>';

  var a = trovaAmbito(s.ambito);
  var p = s.progetto ? trovaProgetto(s.progetto) : null;
  var pezzi = [];
  if (a) pezzi.push(nomeBreve(a));
  if (p) pezzi.push(p.nome);
  if (s.promessoA) pezzi.push("promessa: " + s.promessoA);
  var tipo = trovaTipoData(s.ambito, s.tipoData);
  if (tipo) pezzi.push(tipo.nome);
  if (s.ora) pezzi.push("ore " + s.ora);
  if (s.fissa) pezzi.push("data fissa");
  if (s.ricorre) pezzi.push("ogni settimana");
  var pt = prossimaTappa(s);
  if (pt) pezzi.push(testoTappa(pt));
  return '<button type="button" class="riga-scadenza" data-id="' + esc(s.id) + '">' +
    '<span class="giorni">' + giorni + "</span>" + iconaAmbito(a) +
    "<span>" + '<span class="titolo-scadenza" style="display:block">' + esc(s.titolo) + "</span>" +
    '<span class="didascalia" style="display:block">' + esc(pezzi.join(", ")) + "</span></span></button>";
}

function collegaScadenze(contenitore) {
  contenitore.querySelectorAll(".riga-scadenza").forEach(function (b) {
    b.onclick = function () {
      var s = stato.dati.scadenze.find(function (x) { return x.id === b.getAttribute("data-id"); });
      moduloScadenza(s);
    };
  });
}

function disegnaScadenze() {
  var aperte = scadenzeAperte().filter(scadenzaNelFocus);
  var box = $("scadenze");
  if (!aperte.length) {
    box.innerHTML = '<p class="vuoto">' + (inFocus() ? "Nessuna scadenza per quello che stai guardando." : "Nessuna scadenza in vista.") + "</p>";
  } else {
    box.innerHTML = aperte.slice(0, SCADENZE_IN_VISTA).map(rigaScadenza).join("");
    collegaScadenze(box);
  }
  var vedi = $("vedi-tutto");
  vedi.hidden = aperte.length <= SCADENZE_IN_VISTA;
  vedi.textContent = "vedi tutto";
  vedi.onclick = finestraTutteScadenze;
}

/* Orme: ciò che è nato, le fasi cambiate e i file toccati, le più recenti prima.
   I file toccati non si salvano: Pando li legge dalle cartelle dei progetti. */
function elencoOrme(senzaFocus) {
  var orme = [];
  stato.dati.nati.forEach(function (n) {
    orme.push({ tipo: "nato", data: n.data, testo: "è nato «" + n.titolo + "»", nato: n, progetto: n.progetto ? trovaProgetto(n.progetto) : null });
  });
  stato.dati.orme.forEach(function (o) {
    var p = trovaProgetto(o.progetto);
    if (p) orme.push({ tipo: "cresciuto", data: o.data, testo: "per «" + p.nome + "» " + ARRIVO_FASE[o.fase], fase: o.fase, progetto: p });
  });
  stato.dati.progetti.forEach(function (p) {
    var ultima = "";
    (p.puntatori || []).forEach(function (x) {
      var a = attivitaDelPuntatore(x);
      if (a && a.ultima && a.ultima.slice(0, 10) > ultima) ultima = a.ultima.slice(0, 10);
    });
    if (ultima) orme.push({ tipo: "toccato", data: ultima, testo: "file cambiati in «" + p.nome + "»", progetto: p });
  });
  return orme
    .filter(function (o) { return -giorniDaOggi(o.data) <= 60 && giorniDaOggi(o.data) <= 0; })
    .filter(function (o) { return senzaFocus || (o.tipo === "nato" ? natoNelFocus(o.nato) : progettoNelFocus(o.progetto)); })
    .sort(function (a, b) { return a.data < b.data ? 1 : a.data > b.data ? -1 : 0; });
}

/* ---------- Il seme del giorno: una frase sola che osserva, mai che giudica ----------
   Niente numeri, niente confronti, niente consigli. Se non c'è niente da osservare, tace.
   La frase cambia da un giorno all'altro, ma resta la stessa per tutto il giorno. */
function frasiDelGiorno() {
  var frasi = [];
  var orme = elencoOrme(true);
  var settimana = orme.filter(function (o) { return -giorniDaOggi(o.data) <= 7; });
  // Il ramo più mosso degli ultimi giorni, se ce n'è uno che spicca
  var perAmbito = {};
  settimana.forEach(function (o) {
    var a = o.progetto && o.progetto.ambito;
    if (a && trovaAmbito(a)) perAmbito[a] = (perAmbito[a] || 0) + 1;
  });
  var ordinati = Object.keys(perAmbito).sort(function (x, y) { return perAmbito[y] - perAmbito[x]; });
  if (ordinati.length > 1 && perAmbito[ordinati[0]] >= 2 && perAmbito[ordinati[0]] > perAmbito[ordinati[1]]) {
    frasi.push("In questi giorni il ramo più mosso è «" + trovaAmbito(ordinati[0]).nome + "».");
  }
  // Una crescita recente
  var cresciuto = orme.filter(function (o) { return o.tipo === "cresciuto" && -giorniDaOggi(o.data) <= 3; })[0];
  if (cresciuto) frasi.push(maiuscola(cresciuto.testo) + ".");
  // Una cosa nata da poco
  var nato = settimana.filter(function (o) { return o.tipo === "nato"; })[0];
  if (nato) frasi.push("Di recente " + nato.testo + ".");
  // Semi che aspettano in un ramo che si sta muovendo
  ordinati.forEach(function (a) {
    var semi = stato.dati.idee.filter(function (i) {
      var p = trovaProgetto(i.progetto || i.daProgetto || "");
      return (i.ambito || (p && p.ambito)) === a;
    });
    if (semi.length) frasi.push("Nella sementeria ci sono semi per «" + trovaAmbito(a).nome + "».");
  });
  // L'ultima cosa a cui hai lavorato, se oggi non hai ancora toccato niente: un ricordo, non un compito
  var oggi = oggiISO();
  var vivi = stato.dati.progetti.filter(function (p) { return p.fase !== "frutto"; })
    .map(function (p) { return { p: p, d: ultimaAttivitaDi(p) }; })
    .filter(function (x) { return x.d; })
    .sort(function (x, y) { return x.d < y.d ? 1 : x.d > y.d ? -1 : 0; });
  if (vivi.length && vivi[0].d < oggi && -giorniDaOggi(vivi[0].d) <= 60) {
    frasi.push("L'ultima volta hai lavorato a «" + vivi[0].p.nome + "», " + testoTempoFa(vivi[0].d) + ".");
  }
  // Un seme dimenticato che torna: le idee decantano, poi riaffiorano da sole
  var vecchi = stato.dati.idee.filter(function (i) { return i.data && -giorniDaOggi(i.data) >= 21; });
  if (vecchi.length) {
    var s = vecchi[numeroDelGiorno() % vecchi.length];
    var testo = s.testo.length > 90 ? s.testo.slice(0, 87).replace(/\s+\S*$/, "") + "…" : s.testo;
    frasi.push("Un seme di " + testoTempoFa(s.data) + ": «" + testo + "».");
  }
  return frasi;
}

/* Un numero che cambia ogni giorno e resta uguale per tutto il giorno */
function numeroDelGiorno() {
  var numero = 0;
  oggiISO().split("").forEach(function (c) { numero = (numero * 31 + c.charCodeAt(0)) % 9973; });
  return numero;
}

function disegnaSemeDelGiorno() {
  var box = $("seme-del-giorno");
  var acceso = !(stato.dati.impostazioni && stato.dati.impostazioni.semeDelGiorno === false);
  var frasi = acceso ? frasiDelGiorno() : [];
  var domanda = document.querySelector("#sezione-oggi .domanda-oggi");
  if (!frasi.length) { box.hidden = true; if (domanda) domanda.hidden = false; return; }
  box.textContent = frasi[numeroDelGiorno() % frasi.length];
  box.hidden = false;
  if (domanda) domanda.hidden = true; // sotto «Oggi» parla il seme del giorno
}

function disegnaNati() {
  var orme = elencoOrme().slice(0, 5);
  var box = $("nati");
  $("cronologia-nati").hidden = !stato.dati.nati.length;
  if (!orme.length) {
    box.innerHTML = '<p class="vuoto">' + (inFocus() ? "Ancora nessuna orma per quello che stai guardando." :
      "Qui restano le orme di ciò che nasce e cresce.") + "</p>";
    return;
  }
  var icona = { nato: "frutto", toccato: "seme" };
  box.innerHTML = orme.map(function (o, i) {
    var a = o.progetto ? trovaAmbito(o.progetto.ambito) : null;
    return '<div class="riga-nato orma-' + o.tipo + '"' + (a ? ' style="--colore:' + esc(a.colore) + '"' : "") + ">" +
      '<svg class="ic" aria-hidden="true"><use href="#' + (o.fase || icona[o.tipo]) + '"/></svg>' +
      '<p><button type="button" class="link" data-orma="' + i + '" style="color:inherit;padding:0;text-align:left">' + esc(o.testo) + "</button>" +
      '<span class="didascalia" style="display:block">' + esc(testoTempoFa(o.data)) + "</span></p></div>";
  }).join("");
  box.querySelectorAll("[data-orma]").forEach(function (b) {
    b.onclick = function () {
      var o = orme[+b.getAttribute("data-orma")];
      if (o.tipo === "nato") moduloNato(o.nato); else apriProgetto(o.progetto.id);
    };
  });
}

/* ---------- Finestre e moduli ---------- */

function apriFinestra(html, alSalva) {
  var f = $("finestra");
  var modulo = $("modulo");
  f.classList.remove("larga");
  modulo.innerHTML = html;
  modulo.onsubmit = function (e) {
    var chi = e.submitter ? e.submitter.value : "salva";
    if (chi === "annulla") return; // la finestra si chiude da sola
    if (alSalva) {
      e.preventDefault();
      if (alSalva(chi) !== false) f.close();
    }
  };
  // Invio in un campo vale come «Salva», non come il primo bottone (che sarebbe Annulla)
  modulo.onkeydown = function (e) {
    if (e.key !== "Enter" || e.target.tagName !== "INPUT" || e.target.type === "checkbox") return;
    e.preventDefault();
    var principale = modulo.querySelector(".pulsante.principale");
    if (principale) principale.click();
  };
  if (!f.open) f.showModal();
  var primo = modulo.querySelector("input, textarea, select");
  if (primo) primo.focus();
}

function chiudiFinestra() { $("finestra").close(); }

/* Le copie a portata di mano, dalla pagina principale: salvare e rimettere.
   Il resto (copia automatica, promemoria) resta nelle Impostazioni. */
function finestraCopie() {
  apriFinestra(
    "<h3>Le tue copie</h3>" +
    '<p class="didascalia" id="stato-copia" style="margin:0 0 12px"></p>' +
    '<p style="display:flex;gap:12px;flex-wrap:wrap;margin:0 0 8px">' +
    (sulMac ? '<a class="pulsante pulsante-copia" href="/api/esporta" download id="esporta">Salva una copia sul computer</a>'
      : '<button type="button" class="pulsante pulsante-copia" id="esporta">Salva una copia sul computer</button>') +
    '<button type="button" class="pulsante pulsante-copia" id="riprendi">Rimetti i dati da una copia salvata</button></p>' +
    '<p class="fatto-copia" id="fatto-copia" aria-live="polite" hidden></p>' +
    '<input type="file" id="file-copia" accept=".json,application/json" hidden>' +
    '<p class="aiuto">Rimettendo i dati da una copia, quelli di adesso vengono prima salvati in un file a parte.</p>' +
    '<p class="aiuto">La copia automatica e il promemoria sono nelle <button type="button" class="link" id="vai-impostazioni">Impostazioni</button>.</p>' +
    '<div class="pulsanti"><div class="pulsanti-destra"><button type="submit" class="pulsante" value="annulla" formnovalidate>Chiudi</button></div></div>',
    null
  );
  $("riprendi").onclick = function () { $("file-copia").click(); };
  $("file-copia").onchange = function () {
    var file = this.files[0];
    this.value = "";
    if (file) riprendiDaCopia(file);
  };
  $("vai-impostazioni").onclick = finestraImpostazioni;
  if (sulMac) {
    var leggi = function () {
      fetch("/api/stato", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
        if (!$("stato-copia")) return;
        $("stato-copia").textContent = j.ultimaCopia ? "Ultima copia salvata: " + testoTempoFa(j.ultimaCopia) + "." : "Non hai ancora salvato una copia.";
      }).catch(function () {});
    };
    leggi();
    $("esporta").onclick = function () { copiaFatta(""); setTimeout(leggi, 1500); };
  } else {
    mostraStatoCopia();
    $("esporta").onclick = function () { var nome = esportaDalBrowser(); mostraStatoCopia(); copiaFatta(nome); };
  }
}

function v(nome) {
  var el = $("modulo").elements[nome];
  return el ? el.value.trim() : "";
}

function opzioniAmbiti(scelto) {
  return '<option value="">nessun ambito</option>' + stato.dati.ambiti.map(function (a) {
    return '<option value="' + esc(a.id) + '"' + (a.id === scelto ? " selected" : "") + ">" + esc(a.nome) + "</option>";
  }).join("");
}

function pulsanti(conElimina, extra, etichetta) {
  return '<div class="pulsanti">' +
    (conElimina ? '<button type="submit" class="link" value="elimina" formnovalidate>Elimina</button>' : "") +
    '<div class="pulsanti-destra">' + (extra || "") +
    '<button type="submit" class="pulsante" value="annulla" formnovalidate>Annulla</button>' +
    '<button type="submit" class="pulsante principale" value="salva">' + (etichetta || "Salva") + '</button></div></div>';
}

/* --- Progetto --- */

function moduloProgetto(p) {
  var nuovo = !p;
  p = p || { fase: "seme", voglia: [], ambito: ambitoDelFocus() };
  var voglia = p.voglia || [];
  var tipi = stato.dati.tipi.map(function (t) { return t.nome; });
  apriFinestra(
    "<h3>" + (nuovo ? "Nuovo progetto" : esc(p.nome)) + "</h3>" +
    '<label class="campo"><span>Come si chiama?</span><input name="nome" required value="' + esc(p.nome) + '"></label>' +
    '<label class="campo"><span>In quale ambito?</span><select name="ambito">' + opzioniAmbiti(p.ambito) + "</select></label>" +
    '<label class="campo"><span>Il primo passo, se lo sai già</span><input name="prossimo" value="' + esc(p.prossimoPasso) + '" placeholder="una riga"></label>' +
    // Il resto resta chiuso finché non serve; si apre da solo se dentro c'è già qualcosa
    '<details class="altri-dettagli"' + (!nuovo && (p.tipo || voglia.length || p.note || p.fase !== "seme") ? " open" : "") + ">" +
    "<summary>Altri dettagli <span>tipo, fase, che lavoro è, note</span></summary>" +
    '<label class="campo"><span>Tipo</span><input name="tipo" list="tipi" value="' + esc(p.tipo) + '" placeholder="progetto, scrittura, viaggio, orto..."></label>' +
    '<datalist id="tipi">' + tipi.map(function (t) { return '<option value="' + esc(t) + '">'; }).join("") + "</datalist>" +
    '<label class="campo"><span>Fase</span><select name="fase">' + FASI.map(function (f) {
      return '<option value="' + f + '"' + (f === p.fase ? " selected" : "") + ">" + f + ", " + esc(etichetteDi(p)[FASI.indexOf(f)]) + "</option>";
    }).join("") + "</select></label>" +
    '<div class="campo"><span>Che lavoro è</span><div class="spunte">' +
    '<label><input type="checkbox" name="creare"' + (voglia.indexOf("creare") > -1 ? " checked" : "") + "> creare</label>" +
    '<label><input type="checkbox" name="sistemare"' + (voglia.indexOf("sistemare") > -1 ? " checked" : "") + "> sistemare</label>" +
    "</div></div>" +
    '<label class="campo"><span>Note</span><textarea name="note">' + esc(p.note) + "</textarea></label>" +
    "</details>" +
    pulsanti(!nuovo, "", nuovo ? "Pianta il progetto" : "Salva"),
    function (azione) {
      if (azione === "elimina") return eliminaProgetto(p);
      var m = $("modulo").elements;
      var dati = {
        nome: v("nome"),
        ambito: v("ambito") || null,
        tipo: v("tipo"),
        prossimoPasso: v("prossimo"),
        voglia: ["creare", "sistemare"].filter(function (k) { return m[k].checked; }),
        note: $("modulo").elements.note.value
      };
      if (!dati.nome) return false;
      var cambiato = nuovo || Object.keys(dati).some(function (k) {
        return JSON.stringify(dati[k]) !== JSON.stringify(p[k] == null ? (k === "voglia" ? [] : k === "ambito" ? null : "") : p[k]);
      });
      var fase = v("fase");
      if (fase !== p.fase) cambiato = true;
      if (nuovo) {
        p = Object.assign({ id: nuovoId(), creato: oggiISO(), fase: "seme", puntatori: [] }, dati);
        stato.dati.progetti.push(p);
      } else {
        Object.assign(p, dati);
      }
      cambiaFase(p, fase);
      if (cambiato) toccatoOra(p);
      salva(); disegna(); return true;
    }
  );
}

/* Eliminare un progetto, con la possibilità di tornare indietro subito */
function eliminaProgetto(p) {
  var collegate = stato.dati.scadenze.filter(function (s) { return s.progetto === p.id; });
  var domanda = "Elimino il progetto «" + p.nome + "»?";
  if (collegate.length) domanda += " Le sue scadenze restano, senza collegamento.";
  if (!confirm(domanda)) return false;
  var posto = stato.dati.progetti.indexOf(p);
  stato.dati.progetti.splice(posto, 1);
  collegate.forEach(function (s) { s.progetto = null; });
  chiudiFinestra();
  salva(); tornaACasa(); disegna();
  mostraAvviso("Ho eliminato «" + p.nome + "».", "Annulla", function () {
    if (trovaProgetto(p.id)) { nascondiAvviso(); return; }
    stato.dati.progetti.splice(Math.min(posto, stato.dati.progetti.length), 0, p);
    collegate.forEach(function (s) {
      if (stato.dati.scadenze.indexOf(s) > -1 && !s.progetto) s.progetto = p.id;
    });
    nascondiAvviso();
    salva(); disegna();
  }, "annulla", 15);
  return true;
}

/* --- Scadenza --- */

function moduloScadenza(s, predefiniti) {
  var nuova = !s;
  s = s || Object.assign({ data: "", ambito: ambitoDelFocus(), spostamenti: [] }, predefiniti || {});
  var progetti = stato.dati.progetti.slice().sort(perNome);
  var storico = (s.spostamenti || []).map(function (x) {
    return "<li>dal " + esc(inData(x.da).toLocaleDateString("it-IT")) + " al " + esc(inData(x.a).toLocaleDateString("it-IT")) +
      (x.motivo ? ", " + esc(x.motivo) : "") + "</li>";
  }).join("");
  // Le tappe si cambiano qui sotto e si salvano solo con «Salva»
  var tappeDiPartenza = JSON.parse(JSON.stringify(s.tappe || []));
  var tappe = JSON.parse(JSON.stringify(tappeDiPartenza));
  var tappeModificate = false;

  apriFinestra(
    "<h3>" + (nuova ? "Nuova scadenza" : esc(s.titolo)) + "</h3>" +
    '<label class="campo"><span>Cosa?</span><input name="titolo" required value="' + esc(s.titolo) + '"></label>' +
    '<div class="campo-doppio">' +
    '<label class="campo"><span>Quando?</span><input type="date" name="data" required value="' + esc(s.data) + '"></label>' +
    '<label class="campo"><span>Ora, se serve</span><input type="time" name="ora" value="' + esc(s.ora) + '"></label></div>' +
    (nuova ? "" : '<label class="campo" id="campo-motivo" hidden><span>Perché la sposti</span><input name="motivo" placeholder="una riga, se ti va"></label>') +
    '<label class="campo"><span>In quale ambito?</span><select name="ambito">' + opzioniAmbiti(s.ambito) + "</select></label>" +
    '<details class="altri-dettagli"' + (s.tipoData || s.progetto || s.promessoA || s.ricorre || s.fissa || (s.tappe || []).length ? " open" : "") + ">" +
    "<summary>Altri dettagli <span>tipo di data, progetto, a chi l'hai promesso, se si ripete, tappe</span></summary>" +
    '<label class="campo" id="campo-tipo"><span>Tipo di data</span><select name="tipoData"></select></label>' +
    '<label class="campo"><span>Progetto collegato</span><select name="progetto"><option value="">nessuno</option>' +
    progetti.map(function (p) {
      return '<option value="' + esc(p.id) + '"' + (p.id === s.progetto ? " selected" : "") + ">" + esc(p.nome) + "</option>";
    }).join("") + "</select></label>" +
    '<label class="campo"><span>A chi l\'hai promesso</span><input name="promesso" value="' + esc(s.promessoA) + '" placeholder="un\'amica, i colleghi, la classe..."></label>' +
    '<div class="campo"><label class="spunte"><span style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="ricorre"' + (s.ricorre ? " checked" : "") + '> si ripete ogni settimana</span></label>' +
    '<label class="spunte"><span style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="fissa"' + (s.fissa ? " checked" : "") + '> data fissa, decisa da altri</span></label></div>' +
    '<div class="campo"><span>Promemoria prima della scadenza</span><div id="tappe" class="elenco-tappe"></div>' +
    '<p style="margin:4px 0 0;display:flex;gap:16px"><button type="button" class="link" id="aggiungi-tappa">+ promemoria</button>' +
    '<button type="button" class="link" id="proponi-tappe" hidden>riproponi quelle del tipo</button></p></div>' +
    "</details>" +
    (storico ? '<p class="didascalia">Spostata in passato:</p><ul class="didascalia" style="margin:4px 0 0;padding-left:18px">' + storico + "</ul>" : "") +
    pulsanti(!nuova, nuova ? "" : '<button type="submit" class="pulsante" value="fatta">Fatta</button>'),
    function (azione) {
      if (azione === "elimina") {
        if (!confirm("Elimino la scadenza «" + s.titolo + "»?")) return false;
        stato.dati.scadenze = stato.dati.scadenze.filter(function (x) { return x.id !== s.id; });
        salva(); disegna(); return true;
      }
      if (azione === "fatta") {
        s.fatta = true;
        s.fattaIl = oggiISO();
        // Una scadenza settimanale fatta prepara da sola la prossima, con le sue tappe
        if (s.ricorre) {
          var prossima = prossimaRicorrenza(s);
          stato.dati.scadenze.push({
            id: nuovoId(), titolo: s.titolo, data: prossima, ora: s.ora || "", ambito: s.ambito,
            progetto: s.progetto, promessoA: s.promessoA, ricorre: s.ricorre, spostamenti: [],
            tipoData: s.tipoData || null, fissa: !!s.fissa,
            tappe: tappeProposte(trovaTipoData(s.ambito, s.tipoData), prossima)
          });
        }
        salva(); disegna(); return true;
      }
      var dati = {
        titolo: v("titolo"),
        data: v("data"),
        ora: v("ora"),
        ambito: v("ambito") || null,
        tipoData: v("tipoData") || null,
        progetto: v("progetto") || null,
        promessoA: v("promesso"),
        fissa: $("modulo").elements.fissa.checked,
        ricorre: null,
        tappe: tappe.filter(function (t) { return t.titolo.trim() && t.data; })
          .map(function (t) { return { id: t.id, titolo: t.titolo.trim(), data: t.data, fatta: !!t.fatta }; })
          .sort(function (x, y) { return x.data < y.data ? -1 : 1; })
      };
      if ($("modulo").elements.ricorre.checked) {
        // Il ritmo settimanale resta quello di partenza anche se una volta la sposti
        dati.ricorre = s.ricorre || { ogni: 7, base: dati.data };
      }
      if (!dati.titolo || !dati.data) return false;
      if (nuova) {
        stato.dati.scadenze.push(Object.assign({ id: nuovoId(), spostamenti: [] }, dati));
      } else {
        if (dati.data !== s.data) {
          s.spostamenti = s.spostamenti || [];
          s.spostamenti.push({ da: s.data, a: dati.data, motivo: v("motivo"), il: oggiISO() });
        }
        Object.assign(s, dati);
      }
      salva(); disegna(); return true;
    }
  );

  var el = $("modulo").elements;

  function tipoScelto() { return trovaTipoData(el.ambito.value, el.tipoData.value); }

  function aggiornaTipi() {
    var tipi = tipiDataDi(el.ambito.value);
    var prima = el.tipoData.value || s.tipoData || "";
    el.tipoData.innerHTML = '<option value="">nessun tipo</option>' + tipi.map(function (t) {
      return '<option value="' + esc(t.id) + '"' + (t.id === prima ? " selected" : "") + ">" + esc(t.nome) + "</option>";
    }).join("");
    $("campo-tipo").hidden = !tipi.length;
    aggiornaProponi();
  }

  function aggiornaProponi() {
    var t = tipoScelto();
    $("proponi-tappe").hidden = !(t && t.tappe && t.tappe.length && el.data.value);
  }

  function disegnaTappe() {
    $("tappe").innerHTML = tappe.length ? '<div class="riga-tappa intestazione-date"><span>Fatta</span><span>Cosa fare</span><span>Quando</span><span></span></div>' + tappe.map(function (t, i) {
      return '<div class="riga-tappa" data-i="' + i + '">' +
        '<input type="checkbox" data-campo="fatta" aria-label="fatta"' + (t.fatta ? " checked" : "") + ">" +
        '<input data-campo="titolo" value="' + esc(t.titolo) + '" placeholder="cosa fare" aria-label="cosa fare">' +
        '<input type="date" data-campo="data" value="' + esc(t.data) + '" aria-label="quando">' +
        '<button type="button" class="link" data-togli="' + i + '">togli</button></div>';
    }).join("") : '<p class="didascalia" style="margin:0">Nessun promemoria.</p>';
    $("tappe").querySelectorAll("[data-campo]").forEach(function (x) {
      x.oninput = x.onchange = function () {
        var t = tappe[+x.closest(".riga-tappa").getAttribute("data-i")];
        var campo = x.getAttribute("data-campo");
        t[campo] = campo === "fatta" ? x.checked : x.value;
        tappeModificate = true;
      };
    });
    $("tappe").querySelectorAll("[data-togli]").forEach(function (b) {
      b.onclick = function () { tappe.splice(+b.getAttribute("data-togli"), 1); tappeModificate = true; disegnaTappe(); };
    });
  }

  // Per una scadenza nuova le tappe si propongono da sole, finché non le tocchi.
  // Se sposti una scadenza, le tappe non ancora fatte la seguono.
  function dopoCambioData() {
    if (!el.data.value || tappeModificate) return;
    if (nuova) tappe = tappeProposte(tipoScelto(), el.data.value);
    else if (s.data) {
      var salto = giorniFra(s.data, el.data.value);
      tappe = tappeDiPartenza.map(function (t) {
        var x = Object.assign({}, t);
        if (!x.fatta && x.data) x.data = spostaGiorni(x.data, salto);
        return x;
      });
    }
    disegnaTappe();
  }

  el.ambito.onchange = function () { aggiornaTipi(); if (nuova) dopoCambioData(); };
  el.tipoData.onchange = function () { aggiornaProponi(); if (nuova) dopoCambioData(); };
  el.data.oninput = function () {
    if (!nuova) $("campo-motivo").hidden = el.data.value === s.data; // il motivo serve solo se la data cambia
    aggiornaProponi();
    dopoCambioData();
  };
  $("aggiungi-tappa").onclick = function () {
    tappe.push({ id: nuovoId(), titolo: "", data: "" });
    tappeModificate = true;
    disegnaTappe();
    var ultimi = $("tappe").querySelectorAll('[data-campo="titolo"]');
    ultimi[ultimi.length - 1].focus();
  };
  $("proponi-tappe").onclick = function () {
    tappe = tappe.filter(function (t) { return t.fatta; }).concat(tappeProposte(tipoScelto(), el.data.value));
    tappeModificate = true;
    disegnaTappe();
  };
  aggiornaTipi();
  disegnaTappe();
}

function finestraTutteScadenze() {
  apriFinestra(
    "<h3>Tutte le scadenze</h3>" +
    '<div class="elenco-scadenze" id="tutte">' + scadenzeAperte().map(rigaScadenza).join("") + "</div>" +
    '<div class="pulsanti"><div class="pulsanti-destra"><button type="submit" class="pulsante" value="annulla">Chiudi</button></div></div>'
  );
  collegaScadenze($("tutte"));
}

/* --- Tutto ciò che è nato, per anno e mese --- */

function finestraCronologia() {
  var nati = stato.dati.nati.slice().sort(function (a, b) { return a.data < b.data ? 1 : -1; });
  var html = "", anno = "", mese = "";
  nati.forEach(function (n) {
    var d = inData(n.data);
    var a = String(d.getFullYear());
    var m = d.toLocaleDateString("it-IT", { month: "long" });
    if (a !== anno) { html += '<h4 class="cronologia-anno">' + a + "</h4>"; anno = a; mese = ""; }
    if (m !== mese) { html += '<p class="cronologia-mese">' + esc(m) + "</p>"; mese = m; }
    html += '<div class="riga-nato"><svg class="ic" aria-hidden="true"><use href="#frutto"/></svg>' +
      '<p><button type="button" class="link" data-id="' + esc(n.id) + '" style="color:inherit;padding:0">' + esc(n.titolo) + "</button>" +
      '<span class="didascalia" style="display:block">' + d.getDate() + " " + esc(m) + "</span></p></div>";
  });
  apriFinestra(
    "<h3>Tutto ciò che è nato</h3>" +
    '<div class="elenco-nati cronologia" id="tutti-nati">' + html + "</div>" +
    '<div class="pulsanti"><div class="pulsanti-destra"><button type="submit" class="pulsante" value="annulla">Chiudi</button></div></div>'
  );
  $("tutti-nati").querySelectorAll("button").forEach(function (b) {
    b.onclick = function () {
      moduloNato(stato.dati.nati.find(function (n) { return n.id === b.getAttribute("data-id"); }));
    };
  });
}

/* --- Orme: ciò che è nato (aggiunta a mano) --- */

function moduloNato(n) {
  var nuovo = !n;
  n = n || { data: oggiISO() };
  apriFinestra(
    "<h3>" + (nuovo ? "Cosa è nato" : "È nato") + "</h3>" +
    '<label class="campo"><span>Cosa</span><input name="titolo" required value="' + esc(n.titolo) + '" placeholder="album finito, viaggio prenotato..."></label>' +
    '<label class="campo"><span>Quando</span><input type="date" name="data" required value="' + esc(n.data) + '"></label>' +
    pulsanti(!nuovo),
    function (azione) {
      if (azione === "elimina") {
        stato.dati.nati = stato.dati.nati.filter(function (x) { return x.id !== n.id; });
        salva(); disegna(); return true;
      }
      if (!v("titolo") || !v("data")) return false;
      if (nuovo) stato.dati.nati.push({ id: nuovoId(), titolo: v("titolo"), data: v("data") });
      else { n.titolo = v("titolo"); n.data = v("data"); }
      salva(); disegna(); return true;
    }
  );
}

/* --- Sementeria: le idee, come semi che decantano --- */

/* Il legame proposto per un seme nuovo: la scrivania in cui sei */
function legameDelFocus() {
  var f = stato.focus;
  if (f.indexOf("ambito:") === 0) return "a:" + f.slice(7);
  if (f.indexOf("progetto:") === 0) return "p:" + f.slice(9);
  return "";
}

/* A cosa è legato un seme, in parole: un ambito, un progetto, o il frutto da cui è caduto */
function testoLegame(i) {
  var p = i.progetto ? trovaProgetto(i.progetto) : null;
  if (p) return "per «" + p.nome + "»";
  var a = i.ambito ? trovaAmbito(i.ambito) : null;
  if (a) return a.nome;
  var da = i.daProgetto ? trovaProgetto(i.daProgetto) : null;
  if (da) return "dal frutto di «" + da.nome + "»";
  return "";
}

function finestraIdee(legame) {
  var idee = stato.dati.idee.slice().reverse();
  var vivi = stato.dati.progetti.filter(function (p) { return p.fase !== "frutto"; }).sort(perNome);
  var scelta = function (valore, testo) {
    return '<option value="' + esc(valore) + '"' + (valore === (legame || "") ? " selected" : "") + ">" + esc(testo) + "</option>";
  };
  var opzioni = scelta("", "nessun legame") +
    (stato.dati.ambiti.length ? '<optgroup label="Un ambito">' + stato.dati.ambiti.map(function (a) { return scelta("a:" + a.id, a.nome); }).join("") + "</optgroup>" : "") +
    (vivi.length ? '<optgroup label="Un progetto">' + vivi.map(function (p) { return scelta("p:" + p.id, p.nome); }).join("") + "</optgroup>" : "");
  apriFinestra(
    "<h3>Sementeria · le tue idee</h3>" +
    '<p class="aiuto" style="margin-top:0">Scrivi un\'idea, anche solo una riga. Quando vuoi, può diventare un progetto.</p>' +
    '<label class="campo"><span>Un seme, se ti va</span><textarea name="idea" placeholder="un\'idea, uno spunto, una cosa per il futuro"></textarea></label>' +
    '<label class="campo"><span>Legato a, se vuoi</span><select name="legame">' + opzioni + "</select></label>" +
    (idee.length ? '<ul class="elenco-finestra">' + idee.map(function (i) {
      var l = testoLegame(i);
      return '<li><span><span class="idea-testo">' + esc(i.testo) + "</span>" +
        (l ? '<span class="didascalia" style="display:block">' + esc(l) + "</span>" : "") + "</span>" +
        '<button type="button" class="link" data-id="' + esc(i.id) + '">togli</button></li>';
    }).join("") + "</ul>" : "") +
    '<div class="pulsanti"><div class="pulsanti-destra">' +
    '<button type="submit" class="pulsante" value="annulla" formnovalidate>Chiudi</button>' +
    '<button type="submit" class="pulsante principale" value="salva">Metti nella sementeria</button></div></div>',
    function () {
      var t = $("modulo").elements.idea.value.trim();
      if (t) {
        var seme = { id: nuovoId(), testo: t, data: oggiISO() };
        var l = $("modulo").elements.legame.value;
        if (l.indexOf("a:") === 0 && trovaAmbito(l.slice(2))) seme.ambito = l.slice(2);
        if (l.indexOf("p:") === 0 && trovaProgetto(l.slice(2))) seme.progetto = l.slice(2);
        stato.dati.idee.push(seme);
        salva();
        disegna();
      }
      return true;
    }
  );
  $("modulo").querySelectorAll("li button").forEach(function (b) {
    b.onclick = function () {
      stato.dati.idee = stato.dati.idee.filter(function (i) { return i.id !== b.getAttribute("data-id"); });
      salva();
      disegna();
      finestraIdee(legame);
    };
  });
}

/* --- Ambiti --- */

function finestraAmbiti() {
  apriFinestra(
    "<h3>Ambiti</h3>" +
    '<ul class="elenco-finestra">' + stato.dati.ambiti.map(function (a) {
      return '<li><span style="display:flex;align-items:center;gap:10px">' + (a.icona ? iconaAmbito(a).replace('class="icona-ambito"', 'class="icona-ambito" width="34" height="34"') : '<span class="campione" style="background:' + esc(a.colore) + '"></span>') + "<span>" + esc(a.nome) +
        (a.breve ? ' <span class="didascalia" style="display:inline">(filtro: ' + esc(a.breve) + ")</span>" : "") +
        '</span></span><button type="button" class="link" data-id="' + esc(a.id) + '">modifica</button></li>';
    }).join("") + "</ul>" +
    '<div class="pulsanti"><button type="button" class="link" id="nuovo-ambito">+ nuovo ambito</button>' +
    '<div class="pulsanti-destra"><button type="submit" class="pulsante" value="annulla">Chiudi</button></div></div>'
  );
  $("modulo").querySelectorAll("li button").forEach(function (b) {
    b.onclick = function () { moduloAmbito(trovaAmbito(b.getAttribute("data-id"))); };
  });
  $("nuovo-ambito").onclick = function () { moduloAmbito(null); };
}

function moduloAmbito(a) {
  var nuovo = !a;
  a = a || { colore: COLORI[0][0] };
  // I tipi di data si cambiano qui e si salvano solo con «Salva»
  var tipi = (a.tipiData || []).map(function (t) {
    return { id: t.id, nome: t.nome, tappe: (t.tappe || []).map(function (x) { return { giorniPrima: x.giorniPrima, titolo: x.titolo }; }) };
  });
  apriFinestra(
    "<h3>" + (nuovo ? "Nuovo ambito" : esc(a.nome)) + "</h3>" +
    '<label class="campo"><span>Nome</span><input name="nome" required value="' + esc(a.nome) + '"></label>' +
    '<label class="campo"><span>Nome corto, per la legenda del bosco</span><input name="breve" value="' + esc(a.breve) + '" placeholder="una parola"></label>' +
    '<label class="campo"><span>Colore</span><select name="colore">' + COLORI.map(function (c) {
      return '<option value="' + c[0] + '"' + (c[0] === a.colore ? " selected" : "") + ">" + c[1] + "</option>";
    }).join("") + "</select></label>" +
    '<div class="campo"><span>Icona</span><div class="scelta-icone">' +
    ICONE_AMBITO.map(function (ic) {
      // Un'icona già usata da un altro ambito si può scegliere lo stesso, ma lo si dice
      var gia = stato.dati.ambiti.filter(function (x) { return x !== a && x.icona === ic[0]; }).map(nomeBreve);
      return '<label title="' + esc(ic[1]) + (gia.length ? ", già in " + esc(gia.join(", ")) : "") + '"' + (gia.length ? ' class="gia-usata"' : "") + '><input type="radio" name="icona" value="' + ic[0] + '"' + (a.icona === ic[0] ? " checked" : "") + '>' +
        '<svg class="icona-ambito" aria-hidden="true"><use href="#ambito-' + ic[0] + '"/></svg>' + esc(ic[1]) +
        (gia.length ? '<span class="gia">già in ' + esc(gia.join(", ")) + "</span>" : "") + "</label>";
    }).join("") +
    '<label><input type="radio" name="icona" value=""' + (!a.icona ? " checked" : "") + '><svg class="icona-ambito" aria-hidden="true"></svg>nessuna</label>' +
    "</div></div>" +
    '<div class="campo"><span>Tipi di data</span>' +
    '<p class="aiuto" style="margin:0 0 6px">Per esempio «consegna» o «visita»: Pando ti propone da solo i promemoria prima della data.</p>' +
    '<div id="tipi-data"></div>' +
    '<p style="margin:4px 0 0"><button type="button" class="link" id="aggiungi-tipo">+ tipo di data</button></p></div>' +
    pulsanti(!nuovo),
    function (azione) {
      if (azione === "elimina") { chiediEliminaAmbito(a); return false; }
      if (!v("nome")) return false;
      leggiTipi();
      // Controllo dei tipi: un nome per ciascuno, e tappe scritte in modo comprensibile
      var nuoviTipi = [];
      for (var i = 0; i < tipi.length; i++) {
        var t = tipi[i];
        // Un promemoria senza «cosa» non serve: si lascia andare, senza rimproveri
        var buone = t.tappe.filter(function (x) { return x.titolo.trim(); }).map(function (x) {
          return { giorniPrima: Math.max(0, parseInt(x.giorniPrima, 10) || 0), titolo: x.titolo.trim() };
        }).sort(function (x, y) { return y.giorniPrima - x.giorniPrima; });
        if (!t.nome.trim() && !buone.length) continue;
        if (!t.nome.trim()) { alert("Un tipo di data non ha il nome. Scrivilo, oppure toglilo."); return false; }
        nuoviTipi.push({ id: t.id || nuovoId(), nome: t.nome.trim(), tappe: buone });
      }
      // Un tipo tolto che è usato da qualche data: si chiede prima, e le date restano
      var tolti = (a.tipiData || []).filter(function (t) {
        return !nuoviTipi.some(function (n) { return n.id === t.id; });
      });
      var usate = stato.dati.scadenze.filter(function (s) {
        return s.ambito === a.id && tolti.some(function (t) { return t.id === s.tipoData; });
      });
      if (usate.length) {
        var nomi = tolti.filter(function (t) { return usate.some(function (s) { return s.tipoData === t.id; }); })
          .map(function (t) { return "«" + t.nome + "»"; }).join(", ");
        var quante = usate.length === 1 ? "una data" : usate.length + " date";
        if (!confirm("Togli " + nomi + ", che è usato da " + quante + ". Le date restano, solo senza tipo. Va bene?")) return false;
        usate.forEach(function (s) { s.tipoData = null; });
      }
      var scelta = $("modulo").querySelector('input[name="icona"]:checked');
      var dati = { nome: v("nome"), breve: v("breve"), colore: v("colore"), icona: scelta ? scelta.value : "", tipiData: nuoviTipi };
      if (nuovo) stato.dati.ambiti.push(Object.assign({ id: nuovoId() }, dati));
      else Object.assign(a, dati);
      salva(); disegna();
      finestraAmbiti();
      return false; // resta aperta sull'elenco degli ambiti
    }
  );

  function leggiTipi() {
    $("tipi-data").querySelectorAll(".tipo-data").forEach(function (box) {
      var t = tipi[+box.getAttribute("data-i")];
      t.nome = box.querySelector(".tipo-nome").value;
      t.tappe = Array.prototype.map.call(box.querySelectorAll(".promemoria-tipo"), function (r) {
        return { giorniPrima: r.querySelector(".giorni").value, titolo: r.querySelector(".cosa").value };
      });
    });
  }

  // Ogni tipo: il nome e i promemoria, ciascuno con i giorni e cosa fare in due caselle
  function disegnaTipi() {
    $("tipi-data").innerHTML = tipi.length ? tipi.map(function (t, i) {
      return '<div class="tipo-data" data-i="' + i + '">' +
        '<div style="display:flex;gap:10px;align-items:center"><span class="didascalia" style="display:inline">Nome del tipo:</span><input class="tipo-nome" value="' + esc(t.nome) + '" placeholder="consegna, visita..." aria-label="nome del tipo">' +
        '<button type="button" class="link" data-togli="' + i + '">togli</button></div>' +
        '<p class="didascalia" style="margin:2px 0 0">Cosa vuoi ricordarti prima?</p>' +
        t.tappe.map(function (x, k) {
          return '<div class="promemoria-tipo" data-k="' + k + '">' +
            '<input class="giorni" type="number" min="0" max="365" value="' + esc(x.giorniPrima) + '" aria-label="quanti giorni prima">' +
            '<span class="giorni-prima">' + (+x.giorniPrima === 1 ? "giorno prima:" : "giorni prima:") + "</span>" +
            '<input class="cosa" value="' + esc(x.titolo) + '" placeholder="cosa fare" aria-label="cosa fare">' +
            '<button type="button" class="link" data-togli-promemoria="' + k + '">togli</button></div>';
        }).join("") +
        '<p style="margin:0"><button type="button" class="link" data-aggiungi-promemoria="' + i + '">+ un promemoria prima</button></p></div>';
    }).join("") : '<p class="didascalia" style="margin:0">Nessun tipo, per ora.</p>';
    $("tipi-data").querySelectorAll("[data-togli]").forEach(function (b) {
      b.onclick = function () { leggiTipi(); tipi.splice(+b.getAttribute("data-togli"), 1); disegnaTipi(); };
    });
    $("tipi-data").querySelectorAll("[data-togli-promemoria]").forEach(function (b) {
      b.onclick = function () {
        leggiTipi();
        tipi[+b.closest(".tipo-data").getAttribute("data-i")].tappe.splice(+b.getAttribute("data-togli-promemoria"), 1);
        disegnaTipi();
      };
    });
    $("tipi-data").querySelectorAll("[data-aggiungi-promemoria]").forEach(function (b) {
      b.onclick = function () {
        leggiTipi();
        var i = +b.getAttribute("data-aggiungi-promemoria");
        tipi[i].tappe.push({ giorniPrima: 1, titolo: "" });
        disegnaTipi();
        var righe = $("tipi-data").querySelectorAll('.tipo-data[data-i="' + i + '"] .cosa');
        righe[righe.length - 1].focus();
      };
    });
    // «giorno» o «giorni», mentre scrivi
    $("tipi-data").querySelectorAll(".giorni").forEach(function (g) {
      g.oninput = function () { g.nextElementSibling.textContent = +g.value === 1 ? "giorno prima:" : "giorni prima:"; };
    });
  }

  $("aggiungi-tipo").onclick = function () {
    leggiTipi();
    tipi.push({ id: "", nome: "", tappe: [{ giorniPrima: 1, titolo: "" }] });
    disegnaTipi();
    var nomi = $("tipi-data").querySelectorAll(".tipo-nome");
    nomi[nomi.length - 1].focus();
  };
  disegnaTipi();
}

/* Eliminare un ambito senza perdere in silenzio quello che contiene */
function chiediEliminaAmbito(a) {
  var progetti = stato.dati.progetti.filter(function (p) { return p.ambito === a.id; });
  var scadenze = stato.dati.scadenze.filter(function (s) { return s.ambito === a.id; });
  var altri = stato.dati.ambiti.filter(function (x) { return x.id !== a.id; });

  if (!progetti.length && !scadenze.length) {
    if (!confirm("Elimino l'ambito «" + a.nome + "»? È vuoto.")) return;
    stato.dati.ambiti = altri;
    salva(); disegna(); finestraAmbiti();
    return;
  }

  var conta = [];
  if (progetti.length) conta.push(progetti.length === 1 ? "1 progetto" : progetti.length + " progetti");
  if (scadenze.length) conta.push(scadenze.length === 1 ? "1 scadenza" : scadenze.length + " scadenze");

  apriFinestra(
    "<h3>Eliminare «" + esc(a.nome) + "»</h3>" +
    "<p>In questo ambito " + (progetti.length + scadenze.length === 1 ? "c'è " : "ci sono ") + esc(conta.join(" e ")) + ". Cosa ne faccio?</p>" +
    '<label class="campo"><span>Contenuto</span><select name="destino">' +
    altri.map(function (x) { return '<option value="' + esc(x.id) + '">sposta in «' + esc(x.nome) + "»</option>"; }).join("") +
    '<option value="senza">tieni, senza ambito</option>' +
    '<option value="elimina">elimina anche il contenuto</option>' +
    "</select></label>" +
    '<div class="pulsanti"><div class="pulsanti-destra">' +
    '<button type="submit" class="pulsante" value="annulla" formnovalidate>Annulla</button>' +
    '<button type="submit" class="pulsante principale" value="salva">Elimina l\'ambito</button></div></div>',
    function () {
      var destino = v("destino");
      if (destino === "elimina") {
        if (!confirm("Elimino anche " + conta.join(" e ") + "? Non si torna indietro.")) return false;
        var via = progetti.map(function (p) { return p.id; });
        stato.dati.progetti = stato.dati.progetti.filter(function (p) { return via.indexOf(p.id) < 0; });
        stato.dati.scadenze = stato.dati.scadenze.filter(function (s) { return s.ambito !== a.id; });
        stato.dati.scadenze.forEach(function (s) { if (via.indexOf(s.progetto) > -1) s.progetto = null; });
      } else {
        var nuovo = destino === "senza" ? null : destino;
        progetti.forEach(function (p) { p.ambito = nuovo; });
        scadenze.forEach(function (s) { s.ambito = nuovo; s.tipoData = null; });
      }
      stato.dati.ambiti = altri;
      salva(); disegna(); finestraAmbiti();
      return false;
    }
  );
}

/* ---------- La pagina di un progetto ---------- */

function disegnaSchedaProgetto(p) {
  var a = trovaAmbito(p.ambito);
  var etichette = etichetteDi(p);
  var indiceFase = Math.max(0, FASI.indexOf(p.fase));
  var pezzi = [p.fase + " (" + etichette[indiceFase] + ")"];
  if (p.tipo) pezzi.push(p.tipo);
  if (a) pezzi.push(a.nome);
  var t = testoToccato(ultimaAttivitaDi(p));
  if (t) pezzi.push(t);

  var scadenze = stato.dati.scadenze
    .filter(function (s) { return s.progetto === p.id && !s.fatta; })
    .sort(function (x, y) { return x.data < y.data ? -1 : 1; });
  var puntatori = p.puntatori || [];
  var semi = semiDelProgetto(p);

  $("vista-progetto").innerHTML =
    '<p class="ritorno"><button type="button" class="link" id="torna">&larr; Torna a Pando</button></p>' +
    '<header class="scheda-testa"' + (a ? ' style="--colore-ambito:' + esc(a.colore) + '"' : "") + ">" +
    '<svg class="ic grande" aria-hidden="true"><use href="#' + esc(p.fase) + '"/></svg>' +
    '<div><h2 class="scheda-titolo">' + esc(p.nome) + "</h2>" +
    '<p class="didascalia">' + esc(pezzi.join(", ")) + "</p>" +
    rigaFileInAlto(puntatori) + "</div>" +
    iconaAmbito(a) +
    '<span class="azioni-scheda"><button type="button" class="link" id="modifica-progetto">Modifica</button>' +
    '<button type="button" class="link" id="elimina-progetto">Elimina</button></span>' +
    "</header>" +
    // Il prossimo passo per primo, largo e grande: è la risposta a «cosa faccio adesso?»
    '<section class="scheda-sezione passo-in-cima"' + (a ? ' style="--colore-ambito:' + esc(a.colore) + '"' : "") + '><div class="intestazione"><h3>Prossimo passo</h3></div>' +
    '<input class="campo-libero" id="campo-prossimo" value="' + esc(p.prossimoPasso) + '" placeholder="Dove ti fermi? Una riga per ripartire la prossima volta"></section>' +
    riquadroRipresa(p, semi) +

    '<section class="scheda-sezione">' +
    '<div class="intestazione"><h3>Fase di crescita</h3><button type="button" class="link" id="cambia-etichette">cambia le etichette</button></div>' +
    '<ol class="fasi">' + FASI.map(function (f, i) {
      var attuale = i === indiceFase;
      return '<li><button type="button" class="fase' + (attuale ? " attuale" : "") + '" data-fase="' + f + '"' +
        (attuale ? ' aria-current="step"' : "") + ">" +
        '<svg class="ic" aria-hidden="true"><use href="#' + f + '"/></svg>' +
        '<span class="fase-nome">' + f + "</span>" +
        '<span class="fase-etichetta">' + esc(etichette[i]) + "</span></button></li>";
    }).join("") + "</ol>" +
    (p.fase === "frutto" ? '<p><button type="button" class="link" id="lascia-seme"><svg class="ic piccola"><use href="#seme"/></svg>Lascia cadere un seme nella sementeria</button></p>' : "") +
    "</section>" +

    '<div class="scheda-colonne">' +
    "<div>" +
    '<section class="scheda-sezione"><div class="intestazione"><h3>Note</h3><span class="salvato" id="note-salvate" aria-live="polite"></span></div>' +
    '<textarea class="campo-libero" id="campo-note" rows="8" placeholder="scrivi qui quello che vuoi: si salva da solo">' + esc(p.note) + "</textarea></section>" +
    "</div>" +
    "<div>" +
    '<section class="scheda-sezione" id="sezione-file"><div class="intestazione"><h3>Dove sono i file</h3><button type="button" class="link" id="nuovo-puntatore">+ aggiungi</button></div>' +
    (puntatori.length ? '<ul class="puntatori">' + puntatori.map(rigaPuntatore).join("") + "</ul>"
      : '<p class="vuoto">Ancora nessun posto indicato. Puoi aggiungere ' + (sulMac ? "una cartella " + parole.del : window.showDirectoryPicker ? "una cartella del computer" : "") +
        (sulMac || window.showDirectoryPicker ? " o " : "") + 'un link a un file in uno spazio online.</p>') +
    "</section>" +
    '<section class="scheda-sezione"><div class="intestazione"><h3>Scadenze</h3><button type="button" class="link" id="nuova-scadenza-progetto">+ scadenza</button></div>' +
    (scadenze.length ? '<div class="elenco-scadenze" id="scadenze-progetto">' + scadenze.map(rigaScadenza).join("") + "</div>"
      : '<p class="vuoto">Nessuna scadenza collegata.</p>') +
    "</section>" +
    '<section class="scheda-sezione"><div class="intestazione"><h3>Semi</h3><button type="button" class="link" id="nuovo-seme-progetto">+ seme</button></div>' +
    (semi.length ? '<ul class="semi-progetto">' + semi.map(function (i) {
      return '<li><svg class="ic piccola" aria-hidden="true"><use href="#seme"/></svg><span>' + esc(i.testo) +
        ' <span class="didascalia">' + esc(testoTempoFa(i.data)) + "</span></span></li>";
    }).join("") + "</ul>"
      : '<p class="vuoto">Nessuna idea legata a questo progetto. Se ti viene, mettila qui: la ritrovi quando torni.</p>') +
    "</section>" +
    "</div></div>";

  $("torna").onclick = tornaACasa;
  $("modifica-progetto").onclick = function () { moduloProgetto(p); };
  $("elimina-progetto").onclick = function () { eliminaProgetto(p); };
  $("cambia-etichette").onclick = function () { moduloEtichette(p); };
  document.querySelectorAll("#vista-progetto .fase").forEach(function (b) {
    b.onclick = function () {
      var f = b.getAttribute("data-fase");
      if (f === p.fase) return;
      cambiaFase(p, f);
      toccatoOra(p);
      salva(); disegna();
    };
  });
  if ($("lascia-seme")) $("lascia-seme").onclick = function () { moduloSeme(p); };

  // Prossimo passo e note si salvano da soli quando esci dal campo
  $("campo-prossimo").onchange = function () {
    p.prossimoPasso = this.value.trim(); toccatoOra(p); salva(); disegna();
  };
  $("campo-prossimo").onkeydown = function (e) { if (e.key === "Enter") this.blur(); };
  // Le note si salvano mentre scrivi, un attimo dopo che ti fermi; accanto al titolo, «salvato»
  var attesaNote = null, campo = $("campo-note"), segno = $("note-salvate");
  function salvaNote() { // usa il campo di questa scheda, anche se nel frattempo hai cambiato pagina
    clearTimeout(attesaNote); attesaNote = null;
    if (campo.value === (p.note || "")) return;
    p.note = campo.value; toccatoOra(p); salva();
    var ora = new Date();
    segno.textContent = "salvato alle " + ora.getHours() + ":" + String(ora.getMinutes()).padStart(2, "0");
  }
  $("campo-note").oninput = function () {
    clearTimeout(attesaNote);
    attesaNote = setTimeout(salvaNote, 800);
  };
  $("campo-note").onchange = function () { salvaNote(); };
  window.onpagehide = salvaNote; // chiudendo la finestra non si perde l'ultima frase

  $("nuovo-puntatore").onclick = function () { moduloPuntatore(p, null); };
  $("file-aggiungi").onclick = function () { moduloPuntatore(p, null); };
  document.querySelectorAll("#vista-progetto .file-vai").forEach(function (b) {
    b.onclick = function () {
      var s = $("sezione-file");
      s.scrollIntoView({ behavior: "smooth", block: "center" });
      s.classList.remove("in-evidenza"); void s.offsetWidth; s.classList.add("in-evidenza");
    };
  });
  document.querySelectorAll("#vista-progetto .puntatori [data-azione]").forEach(function (b) {
    var punt = puntatori.find(function (x) { return x.id === b.getAttribute("data-id"); });
    b.onclick = function () {
      var azione = b.getAttribute("data-azione");
      if (azione === "finder") mostraNelFinder(punt);
      if (azione === "permetti") permessoCartella("punt:" + punt.id, false, true).then(function () { leggiCartelleScelte(); });
      if (azione === "modifica") moduloPuntatore(p, punt);
    };
  });
  controllaPuntatori(puntatori);

  $("nuovo-seme-progetto").onclick = function () { finestraIdee("p:" + p.id); };
  $("nuova-scadenza-progetto").onclick = function () {
    moduloScadenza(null, { progetto: p.id, ambito: p.ambito });
  };
  if ($("scadenze-progetto")) collegaScadenze($("scadenze-progetto"));
}

/* --- Puntatori ai file --- */

function nomeDalPercorso(indirizzo) {
  var pulito = indirizzo.replace(/\/+$/, "");
  return decodeURIComponent(pulito.split("/").pop() || pulito);
}

/* I semi di un progetto: quelli legati a lui e quelli caduti dal suo frutto, dal più recente */
function semiDelProgetto(p) {
  return stato.dati.idee
    .filter(function (i) { return i.progetto === p.id || i.daProgetto === p.id; })
    .slice().reverse();
}

/* «Dove eri rimasto»: per un progetto fermo da più di due settimane, quello che Pando sa già,
   in poche righe. Non chiede niente e sparisce da solo appena lo tocchi. */
var GIORNI_RIPRESA = 14;
function riquadroRipresa(p, semi) {
  if (p.fase === "frutto") return "";
  var ultima = ultimaAttivitaDi(p) || p.creato;
  if (!ultima || -giorniDaOggi(ultima) <= GIORNI_RIPRESA) return "";
  var righe = [];
  righe.push(esc("L'ultima volta è stata " + testoTempoFa(ultima) + ", in fase di " + etichettaFase(p) + "."));
  var crescite = stato.dati.orme.filter(function (o) { return o.progetto === p.id; });
  var crescita = crescite[crescite.length - 1];
  if (crescita && crescita.data !== ultima) righe.push(esc("L'ultima crescita: " + ARRIVO_FASE[crescita.fase] + ", " + testoTempoFa(crescita.data) + "."));
  // Il prossimo passo non si ripete qui: sta già in cima alla pagina, appena sopra
  var note = (p.note || "").split(/\n\s*\n|\n/).map(function (r) { return r.trim(); }).filter(Boolean);
  if (note.length) {
    var ultimaNota = note[note.length - 1];
    if (ultimaNota.length > 160) ultimaNota = ultimaNota.slice(0, 157).replace(/\s+\S*$/, "") + "…";
    righe.push("<b>Dalle note:</b> «" + esc(ultimaNota) + "»");
  }
  if (semi.length) righe.push("<b>" + (semi.length === 1 ? "Un seme ti aspetta:" : "Dei semi ti aspettano:") + "</b> " +
    semi.slice(0, 2).map(function (i) { return "«" + esc(i.testo) + "»"; }).join(", "));
  var am = trovaAmbito(p.ambito); // il bordo nel colore dell'ambito, come la testata
  return '<section class="ripresa" aria-label="Dove eri rimasto"' + (am ? ' style="--colore-ambito:' + esc(am.colore) + '"' : "") + ">" +
    "<h3>Dove eri rimasto</h3>" +
    righe.map(function (r) { return "<p>" + r + "</p>"; }).join("") +
    '<p class="didascalia">Riprendi da dove vuoi, anche solo da una riga.</p></section>';
}

/* Sotto il nome del progetto: i posti dei file, a colpo d'occhio.
   Un link si apre subito; una cartella porta alla sezione «Dove sono i file», più in basso. */
function rigaFileInAlto(puntatori) {
  var voci = puntatori.map(function (x) {
    var nome = esc(x.nome || nomeDalPercorso(x.indirizzo));
    if (x.tipo === "link" && /^https?:\/\//i.test(x.indirizzo))
      return '<a class="link" href="' + esc(x.indirizzo) + '" target="_blank" rel="noopener noreferrer">' + nome + "</a>";
    return '<button type="button" class="link file-vai">' + nome + "</button>";
  });
  return '<p class="riga-file"><b>I file:</b> ' +
    (voci.length ? voci.join(", ") : "nessun posto indicato") +
    ' · <button type="button" class="link" id="file-aggiungi">+ aggiungi</button></p>';
}

function rigaPuntatore(x) {
  var nome = x.nome || nomeDalPercorso(x.indirizzo);
  var azioni;
  if (x.tipo === "link" && /^https?:\/\//i.test(x.indirizzo)) {
    azioni = '<a class="link" href="' + esc(x.indirizzo) + '" target="_blank" rel="noopener noreferrer">apri</a>';
  } else if (x.tipo === "link") {
    azioni = ""; // un link che non inizia con http non si apre
  } else if (x.tipo === "cartella") {
    // Una cartella scelta nel browser: Pando ne guarda solo le date
    azioni = sulMac ? "" : '<button type="button" class="link" data-azione="permetti" data-id="' + esc(x.id) + '" hidden>permetti</button>';
  } else if (!sulMac) {
    azioni = ""; // dal browser non si apre il Finder
  } else {
    azioni = '<button type="button" class="link" data-azione="finder" data-id="' + esc(x.id) + '">' + parole.mostra + "</button>";
  }
  return '<li data-puntatore="' + esc(x.id) + '">' +
    '<div><span class="puntatore-nome">' + esc(nome) + "</span>" +
    '<span class="didascalia puntatore-dove">' + (x.tipo === "link" ? "link, " : x.tipo === "cartella" ? (sulMac ? "cartella scelta in un browser, " : "cartella scelta, ") : sulMac ? parole.sul + ", " : "sul computer, ") + esc(x.indirizzo) + "</span>" +
    '<span class="didascalia puntatore-stato"></span></div>' +
    '<div class="puntatore-azioni">' + azioni +
    '<button type="button" class="link" data-azione="modifica" data-id="' + esc(x.id) + '">modifica</button></div></li>';
}

/* Per i percorsi del Mac chiede al programma se esistono (solo la data, mai il contenuto) */
function controllaPuntatori(puntatori) {
  if (!sulMac) { mostraStatoCartelle(puntatori); return; }
  puntatori.filter(function (x) { return x.tipo === "mac"; }).forEach(function (x) {
    fetch("/api/percorso?p=" + encodeURIComponent(x.indirizzo))
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var riga = document.querySelector('[data-puntatore="' + CSS.escape(String(x.id)) + '"]');
        if (!riga) return;
        if (!j.esiste) {
          riga.querySelector(".puntatore-stato").textContent = "non è su " + parole.questo + " (forse sull'altro PC)";
          var b = riga.querySelector('[data-azione="finder"]');
          if (b) b.hidden = true;
          return;
        }
        riga.querySelector(".puntatore-stato").textContent = testoAttivitaPuntatore(stato.attivita[x.indirizzo]);
      })
      .catch(function () {});
  });
}

function testoAttivitaPuntatore(a) {
  if (!a) return "";
  if (a.stato === "permesso" && suLinux) return "Il computer non mi lascia leggere questa cartella.";
  if (a.stato === "permesso") return "macOS non mi lascia leggere questa cartella. Vedi le Impostazioni di Sistema, Privacy, File e cartelle.";
  if (!a.ultima) return "";
  var t = "ultima modifica " + testoTempoFa(a.ultima.slice(0, 10));
  if (a.stato === "parziale") t += " (cartella molto grande, guardata solo in parte)";
  return t;
}

function mostraNelFinder(x) {
  fetch("/api/apri", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ percorso: x.indirizzo })
  })
    .then(function (r) { return r.json().then(function (j) { return { r: r, j: j }; }); })
    .then(function (z) { if (!z.r.ok) alert(z.j.errore || "Non riesco ad aprirlo."); })
    .catch(function () { alert("Il programma di Pando sembra spento."); });
}

/* Capisce se è un link (http) o un percorso del Mac. Restituisce null se non va bene. */
function leggiIndirizzo(testo) {
  var t = testo.trim().replace(/^['"]|['"]$/g, "");
  if (!t) return null;
  if (/^https?:\/\//i.test(t)) return { tipo: "link", indirizzo: t };
  if (/^file:\/\//i.test(t)) {
    try { t = decodeURIComponent(t.replace(/^file:\/\/(localhost)?/i, "")); } catch (e) { return null; }
  }
  if (t.charAt(0) === "/" || t.charAt(0) === "~") return { tipo: "mac", indirizzo: t };
  return null;
}

function moduloPuntatore(p, x) {
  if (x && x.tipo === "cartella") { moduloCartella(p, x); return; }
  var nuovo = !x;
  x = x || {};
  var conCartella = nuovo && !sulMac && !!window.showDirectoryPicker;
  apriFinestra(
    "<h3>" + (nuovo ? "Dove sono i file" : "Dove sono i file") + "</h3>" +
    (conCartella
      ? '<p style="margin:0 0 6px"><button type="button" class="link" id="scegli-cartella">Scegli una cartella sul computer</button></p>' +
        '<p class="aiuto">Pando ne guarda solo le date di modifica, per le Orme. Non apre i file e non li manda da nessuna parte. Oppure scrivi qui sotto un percorso o un link.</p>'
      : "") +
    '<label class="campo"><span>Percorso ' + (suLinux ? "sul computer" : "sul Mac") + ' o link</span><input name="indirizzo" required value="' + esc(x.indirizzo) + '" placeholder="' + parole.percorso + ' oppure https://..."></label>' +
    '<p class="aiuto">' + (suLinux
      ? "Per copiare il percorso: nel gestore dei file seleziona la cartella, premi Ctrl+C e incolla qui."
      : "Per copiare il percorso dal Finder: tasto destro sulla cartella, tieni premuto il tasto Opzione e scegli «Copia come nome percorso».") + ' Per un file in uno spazio online (iCloud Drive, Google Drive, OneDrive, Dropbox o kDrive) basta incollare il link.</p>' +
    '<label class="campo"><span>Nome da mostrare</span><input name="nome" value="' + esc(x.nome) + '" placeholder="facoltativo"></label>' +
    '<p class="aiuto" id="errore-indirizzo" hidden>Non lo riconosco: deve iniziare con / (un percorso ' + parole.del + ') o con https:// (un link).</p>' +
    pulsanti(!nuovo),
    function (azione) {
      p.puntatori = p.puntatori || [];
      if (azione === "elimina") {
        p.puntatori = p.puntatori.filter(function (y) { return y.id !== x.id; });
        salva(); disegna(); return true;
      }
      var letto = leggiIndirizzo(v("indirizzo"));
      if (!letto) { $("errore-indirizzo").hidden = false; return false; }
      var dati = { tipo: letto.tipo, indirizzo: letto.indirizzo, nome: v("nome") };
      if (nuovo) p.puntatori.push(Object.assign({ id: nuovoId() }, dati));
      else Object.assign(x, dati);
      salva(); disegna(); return true;
    }
  );
  // Il bottone «Elimina» qui toglie solo il puntatore, non i file
  var b = $("modulo").querySelector('button[value="elimina"]');
  if (b) b.textContent = "Togli questo posto";
  if (conCartella) $("scegli-cartella").onclick = function () {
    var nome = v("nome");
    scegliCartellaPer(p, null, nome);
  };
}

/* Una cartella scelta nel browser: si può dare un nome, sceglierla di nuovo o toglierla */
function moduloCartella(p, x) {
  var puoScegliere = !sulMac && !!window.showDirectoryPicker;
  apriFinestra(
    "<h3>Dove sono i file</h3>" +
    '<p class="aiuto" style="margin-top:0">La cartella «' + esc(x.indirizzo) + '», scelta in un browser. Pando ne guarda solo le date di modifica.</p>' +
    (puoScegliere ? '<p style="margin:0 0 8px"><button type="button" class="link" id="scegli-cartella">Scegli di nuovo la cartella</button></p>' : "") +
    '<label class="campo"><span>Nome da mostrare</span><input name="nome" value="' + esc(x.nome) + '" placeholder="facoltativo"></label>' +
    pulsanti(true),
    function (azione) {
      if (azione === "elimina") {
        p.puntatori = (p.puntatori || []).filter(function (y) { return y.id !== x.id; });
        togliCartella("punt:" + x.id);
        delete stato.attivita["cartella:" + x.id];
        salva(); disegna(); return true;
      }
      x.nome = v("nome");
      salva(); disegna(); return true;
    }
  );
  var b = $("modulo").querySelector('button[value="elimina"]');
  if (b) b.textContent = "Togli questo posto";
  if (puoScegliere) $("scegli-cartella").onclick = function () { scegliCartellaPer(p, x, v("nome")); };
}

function scegliCartellaPer(p, x, nome) {
  window.showDirectoryPicker({ id: "pando-progetti", mode: "read" }).then(function (cartella) {
    p.puntatori = p.puntatori || [];
    if (!x) { x = { id: nuovoId(), tipo: "cartella" }; p.puntatori.push(x); }
    x.indirizzo = cartella.name;
    x.nome = nome || x.nome || "";
    return salvaCartella("punt:" + x.id, cartella).then(function () {
      chiudiFinestra();
      salva(); disegna();
      leggiCartelleScelte();
    });
  }).catch(function (e) {
    if (e && e.name === "AbortError") return; // hai chiuso la finestra senza scegliere
    alert("Non sono riuscito a tenere questa cartella (" + (e && e.message) + ").");
  });
}

/* --- Etichette delle fasi per questo progetto --- */

function moduloEtichette(p) {
  var base = etichetteDelTipo(p.tipo);
  var proprie = p.etichette || [];
  apriFinestra(
    "<h3>Etichette delle fasi</h3>" +
    '<p class="aiuto" style="margin-top:0">Valgono solo per «' + esc(p.nome) + '». Un campo vuoto usa l\'etichetta del tipo ' +
    (p.tipo ? "«" + esc(p.tipo) + "»" : "generico") + ".</p>" +
    FASI.map(function (f, i) {
      return '<label class="campo"><span>' + f + '</span><input name="e' + i + '" value="' + esc(proprie[i] || "") + '" placeholder="' + esc(base[i]) + '"></label>';
    }).join("") +
    pulsanti(false),
    function () {
      var nuove = FASI.map(function (f, i) { return v("e" + i); });
      if (nuove.some(function (e) { return e; })) p.etichette = nuove;
      else delete p.etichette;
      salva(); disegna(); return true;
    }
  );
}

/* --- Dal frutto ricade un seme --- */

function moduloSeme(p) {
  apriFinestra(
    "<h3>Un seme da «" + esc(p.nome) + "»</h3>" +
    '<label class="campo"><span>L\'idea</span><textarea name="idea" required></textarea></label>' +
    '<p class="aiuto">Finisce nella sementeria, con un ricordo del progetto da cui è nato.</p>' +
    pulsanti(false),
    function () {
      var t = $("modulo").elements.idea.value.trim();
      if (!t) return false;
      stato.dati.idee.push({ id: nuovoId(), testo: t, data: oggiISO(), daProgetto: p.id });
      salva(); return true;
    }
  );
}

/* ---------- Tipi di data e tappe intermedie ---------- */

function isoDa(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function spostaGiorni(iso, n) {
  var d = inData(iso);
  d.setDate(d.getDate() + n);
  return isoDa(d);
}

function giorniFra(da, a) { return Math.round((inData(a) - inData(da)) / 86400000); }

function dataBreve(iso) {
  var d = inData(iso);
  return d.getDate() + " " + d.toLocaleDateString("it-IT", { month: "long" });
}

function tipiDataDi(idAmbito) {
  var a = trovaAmbito(idAmbito);
  return (a && a.tipiData) || [];
}

function trovaTipoData(idAmbito, idTipo) {
  return tipiDataDi(idAmbito).find(function (t) { return t.id === idTipo; }) || null;
}

/* Le tappe che Pando propone per una scadenza: quelle del suo tipo, contate all'indietro.
   Quelle che cadrebbero nel passato non si propongono. */
function tappeProposte(tipo, dataScadenza) {
  if (!tipo || !dataScadenza) return [];
  var oggi = oggiISO();
  return (tipo.tappe || [])
    .map(function (t) { return { id: nuovoId(), titolo: t.titolo, data: spostaGiorni(dataScadenza, -(t.giorniPrima || 0)) }; })
    .filter(function (t) { return t.data >= oggi; })
    .sort(function (x, y) { return x.data < y.data ? -1 : 1; });
}

function prossimaTappa(s) {
  return (s.tappe || [])
    .filter(function (t) { return !t.fatta && t.data; })
    .sort(function (x, y) { return x.data < y.data ? -1 : 1; })[0] || null;
}

function testoTappa(t) {
  var g = giorniDaOggi(t.data);
  var quando = g > 1 ? " (tra " + g + " giorni)" : g === 1 ? " (domani)" : g === 0 ? " (oggi)" : "";
  return "tappa: " + t.titolo + quando;
}

/* Le tappe scritte in un ambito: una per riga, «quanti giorni prima, cosa fare». */
/* Chi aveva già Pando prima dei tipi di data li riceve dai suoi file di partenza, una volta sola. */
function completaDallaPartenza(d) {
  var daCompletare = d.ambiti.filter(function (a) { return a.tipiData === undefined; });
  if (!daCompletare.length) return;
  fetch("/api/partenza", { cache: "no-store" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (p) {
      if (!p || !Array.isArray(p.ambiti) || stato.dati !== d) return;
      var cambiato = false;
      daCompletare.forEach(function (a) {
        var x = p.ambiti.find(function (y) { return y.id === a.id; });
        a.tipiData = x && Array.isArray(x.tipiData) ? JSON.parse(JSON.stringify(x.tipiData)) : [];
        cambiato = true;
      });
      if (cambiato) { salva(); disegna(); }
    })
    .catch(function () {});
}

/* ---------- Date fisse: a mano o da un file ---------- */

function dataValida(a, m, g) {
  var d = new Date(a, m - 1, g, 12);
  if (d.getFullYear() !== a || d.getMonth() !== m - 1 || d.getDate() !== g) return null;
  return isoDa(d);
}

/* Capisce una data scritta all'italiana (12/11/2026, 12-11-26, 12.11.2026) o come 2026-11-12.
   Se dopo la data c'è un'ora (15:30), prende anche quella. */
function leggiData(testo) {
  var t = String(testo).trim();
  var m = t.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})(?:[ T,]+(\d{1,2})[:.](\d{2}))?/);
  if (m) {
    var anno = parseInt(m[3], 10);
    if (anno < 100) anno += 2000;
    var iso = dataValida(anno, parseInt(m[2], 10), parseInt(m[1], 10));
    return iso ? { data: iso, ora: m[4] ? m[4].padStart(2, "0") + ":" + m[5] : "" } : null;
  }
  m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/);
  if (m) {
    var iso2 = dataValida(parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10));
    return iso2 ? { data: iso2, ora: m[4] ? m[4].padStart(2, "0") + ":" + m[5] : "" } : null;
  }
  return null;
}

function duePuntiFuoriVirgolette(riga) {
  var dentro = false;
  for (var i = 0; i < riga.length; i++) {
    if (riga[i] === '"') dentro = !dentro;
    else if (riga[i] === ":" && !dentro) return i;
  }
  return -1;
}

/* Un file .ics: prende gli eventi, con data, ora e titolo. */
function leggiICS(testo) {
  var righe = testo.replace(/\r\n?/g, "\n").replace(/\n[ \t]/g, "").split("\n");
  var eventi = [], pila = [], ev = null;
  righe.forEach(function (riga) {
    if (/^BEGIN:/i.test(riga)) {
      var c = riga.slice(6).trim().toUpperCase();
      pila.push(c);
      if (c === "VEVENT") ev = {};
      return;
    }
    if (/^END:/i.test(riga)) {
      if (pila.pop() === "VEVENT" && ev) { eventi.push(ev); ev = null; }
      return;
    }
    if (!ev || pila[pila.length - 1] !== "VEVENT") return; // per esempio gli allarmi dentro un evento
    var i = duePuntiFuoriVirgolette(riga);
    if (i < 0) return;
    var nome = riga.slice(0, i).split(";")[0].toUpperCase();
    var valore = riga.slice(i + 1);
    if (nome === "SUMMARY") ev.titolo = valore.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();
    else if (nome === "DTSTART") ev.inizio = valore.trim();
    else if (nome === "RRULE") ev.ripete = true;
    else if (nome === "STATUS" && /CANCELLED/i.test(valore)) ev.annullato = true;
  });
  var voci = [];
  eventi.forEach(function (e) {
    if (e.annullato || !e.inizio) return;
    var m = e.inizio.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})\d{0,2}(Z)?)?/);
    if (!m) return;
    var data, ora = "";
    if (m[4] && m[6]) {
      // Ora del meridiano zero: si porta all'ora del Mac
      var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
      data = isoDa(d);
      ora = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    } else {
      data = dataValida(+m[1], +m[2], +m[3]);
      if (m[4] && !(m[4] === "00" && m[5] === "00")) ora = m[4] + ":" + m[5];
    }
    if (data) voci.push({ data: data, ora: ora, titolo: e.titolo || "", ripete: !!e.ripete });
  });
  return voci;
}

function dividiCSV(riga, sep) {
  var celle = [], cella = "", dentro = false;
  for (var i = 0; i < riga.length; i++) {
    var c = riga[i];
    if (dentro) {
      if (c === '"' && riga[i + 1] === '"') { cella += '"'; i++; }
      else if (c === '"') dentro = false;
      else cella += c;
    } else if (c === '"') dentro = true;
    else if (c === sep) { celle.push(cella.trim()); cella = ""; }
    else cella += c;
  }
  celle.push(cella.trim());
  return celle;
}

/* Una tabella CSV: in ogni riga cerca una data; il primo testo diventa la descrizione.
   Una cella uguale al nome di un tipo di data dell'ambito diventa il tipo. */
function leggiCSV(testo, tipi) {
  var linee = testo.replace(/\r\n?/g, "\n").split("\n").filter(function (l) { return l.trim(); });
  if (!linee.length) return [];
  var sep = [";", "\t", ","].map(function (s) { return [s, linee[0].split(s).length]; })
    .sort(function (x, y) { return y[1] - x[1]; })[0][0];
  var voci = [];
  linee.forEach(function (l) {
    var celle = dividiCSV(l, sep);
    var trovata = null, ora = "", titolo = "", tipo = "";
    celle.forEach(function (c) {
      if (!c) return;
      if (!trovata) { var d = leggiData(c); if (d) { trovata = d; return; } }
      var o = c.match(/^(\d{1,2})[:.](\d{2})$/);
      if (o && !ora) { ora = o[1].padStart(2, "0") + ":" + o[2]; return; }
      var t = tipi.find(function (x) { return x.nome.toLowerCase() === c.toLowerCase(); });
      if (t && !tipo) { tipo = t.id; return; }
      if (!titolo) titolo = c;
    });
    if (trovata) voci.push({ data: trovata.data, ora: trovata.ora || ora, titolo: titolo, tipo: tipo });
  });
  return voci;
}

function testoDelFile(file) {
  return file.arrayBuffer().then(function (buf) {
    var t;
    try { t = new TextDecoder("utf-8", { fatal: true }).decode(buf); }
    catch (e) { t = new TextDecoder("windows-1252").decode(buf); } // i CSV di Excel spesso non sono in UTF-8
    return t.replace(/^﻿/, "");
  });
}

function finestraDateFisse() {
  var ambiti = stato.dati.ambiti;
  var ambito = ambitoDelFocus() || (ambiti[0] ? ambiti[0].id : "");
  function vuota() { return { usa: true, data: "", ora: "", titolo: "", tipo: "", nota: "" }; }
  var righe = [vuota(), vuota(), vuota(), vuota(), vuota()];

  apriFinestra(
    "<h3>Date fisse · appuntamenti</h3>" +
    '<p class="aiuto" style="margin-top:0">Le date decise da altri: una visita, una riunione, una consegna. Scrivile qui, anche tante insieme. Diventano scadenze, con il segno «data fissa».</p>' +
    '<label class="campo"><span>In quale ambito?</span><select name="ambito" id="ambito-date">' + opzioniAmbiti(ambito) + "</select></label>" +
    '<p id="esito-file" class="esito-file" hidden></p>' +
    '<div class="tabella-date" id="righe-date"></div>' +
    '<p style="margin:6px 0 0"><button type="button" class="link" id="altre-righe">+ altre righe</button></p>' +
    // I file, per chi li ha: in fondo e chiusi, così la parte semplice viene prima
    '<details class="altri-dettagli" style="margin-top:14px"><summary>Hai già le date in un calendario? <span>un file del calendario o una tabella</span></summary>' +
    '<p class="aiuto" style="margin:0 0 8px">Dal Calendario del Mac: menu File, poi Esporta. Ne esce un file che finisce in .ics: sceglilo qui. Va bene anche una tabella salvata come CSV, con una colonna per la data. Il file si legge qui nella pagina e non viene copiato.</p>' +
    '<input type="file" id="file-date" accept=".ics,.csv,.txt,text/calendar,text/csv" aria-label="scegli il file del calendario"></details>' +
    '<p class="aiuto" style="margin-top:12px">Pando non legge da solo i tuoi calendari, per scelta: sei tu a decidere cosa entra e quando.</p>' +
    '<div class="pulsanti"><div class="pulsanti-destra">' +
    '<button type="submit" class="pulsante" value="annulla" formnovalidate>Annulla</button>' +
    '<button type="submit" class="pulsante principale" value="salva">Aggiungi le date</button></div></div>',
    function () {
      var buone = righe.filter(function (r) { return r.usa && r.data && r.titolo.trim(); });
      var mezze = righe.filter(function (r) { return r.usa && (!r.data !== !r.titolo.trim()); });
      if (mezze.length) { esito("In qualche riga manca la data o la descrizione. Completala, o togli la spunta."); return false; }
      if (!buone.length) { esito("Non c'è ancora nessuna data da aggiungere."); return false; }
      var id = $("ambito-date").value || null;
      buone.forEach(function (r) {
        var tipo = trovaTipoData(id, r.tipo);
        stato.dati.scadenze.push({
          id: nuovoId(), titolo: r.titolo.trim(), data: r.data, ora: r.ora || "", ambito: id,
          tipoData: tipo ? tipo.id : null, fissa: true, spostamenti: [], tappe: tappeProposte(tipo, r.data)
        });
      });
      salva(); disegna();
      return true;
    }
  );
  $("finestra").classList.add("larga");

  function esito(testo) { var e = $("esito-file"); e.textContent = testo; e.hidden = !testo; }

  function giaPresente(r, finoA) {
    var t = r.titolo.trim().toLowerCase();
    var inPando = stato.dati.scadenze.some(function (s) { return s.data === r.data && (s.titolo || "").trim().toLowerCase() === t; });
    var inElenco = righe.slice(0, finoA).some(function (x) { return x.usa && x.data === r.data && x.titolo.trim().toLowerCase() === t; });
    return inPando || inElenco;
  }

  function disegnaRighe() {
    var tipi = tipiDataDi($("ambito-date").value);
    var opzioni = function (scelto) {
      return '<option value="">nessun tipo</option>' + tipi.map(function (t) {
        return '<option value="' + esc(t.id) + '"' + (t.id === scelto ? " selected" : "") + ">" + esc(t.nome) + "</option>";
      }).join("");
    };
    $("righe-date").innerHTML =
      '<div class="riga-data intestazione-date"><span>Aggiungi</span><span>Quando</span><span>Cosa</span><span>Tipo</span></div>' +
      righe.map(function (r, i) {
        return '<div class="riga-data" data-i="' + i + '">' +
          '<input type="checkbox" data-campo="usa" aria-label="aggiungi questa data"' + (r.usa ? " checked" : "") + ">" +
          '<input type="date" data-campo="data" value="' + esc(r.data) + '" aria-label="quando">' +
          '<input data-campo="titolo" value="' + esc(r.titolo) + '" placeholder="' + (i === 0 ? "visita dal dentista..." : "") + '" aria-label="cosa">' +
          '<select data-campo="tipo" aria-label="tipo">' + opzioni(r.tipo) + "</select>" +
          (r.nota || r.ora ? '<span class="didascalia nota-data">' + esc([r.ora ? "ore " + r.ora : "", r.nota].filter(Boolean).join(", ")) + "</span>" : "") +
          "</div>";
      }).join("");
    $("righe-date").querySelectorAll("[data-campo]").forEach(function (el) {
      el.oninput = el.onchange = function () {
        var r = righe[+el.closest(".riga-data").getAttribute("data-i")];
        var campo = el.getAttribute("data-campo");
        r[campo] = campo === "usa" ? el.checked : el.value;
      };
    });
  }

  $("ambito-date").onchange = function () {
    var tipi = tipiDataDi(this.value);
    righe.forEach(function (r) { if (!tipi.some(function (t) { return t.id === r.tipo; })) r.tipo = ""; });
    disegnaRighe();
  };
  $("altre-righe").onclick = function () {
    for (var i = 0; i < 5; i++) righe.push(vuota());
    disegnaRighe();
  };
  $("file-date").onchange = function () {
    var file = this.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { esito("Il file è troppo grande per un calendario."); return; }
    testoDelFile(file).then(function (testo) {
      var tipi = tipiDataDi($("ambito-date").value);
      var ics = /BEGIN:VCALENDAR/i.test(testo);
      var voci = ics ? leggiICS(testo) : leggiCSV(testo, tipi);
      if (!voci.length) { esito("In questo file non trovo date. Se è una tabella, controlla che una colonna abbia date come 12/11/2026."); return; }
      var oggi = oggiISO();
      var future = voci.filter(function (x) { return x.data >= oggi; })
        .sort(function (x, y) { return x.data < y.data ? -1 : 1; });
      var passate = voci.length - future.length;
      var troppe = future.length > 300;
      future = future.slice(0, 300);
      righe = righe.filter(function (r) { return r.data || r.titolo.trim(); });
      future.forEach(function (x) {
        var r = { usa: true, data: x.data, ora: x.ora || "", titolo: x.titolo || "", tipo: x.tipo || "", nota: "" };
        if (!r.tipo && r.titolo) {
          // Se il titolo contiene il nome di un tipo, lo propone
          var t = tipi.find(function (y) { return r.titolo.toLowerCase().indexOf(y.nome.toLowerCase()) > -1; });
          if (t) r.tipo = t.id;
        }
        if (giaPresente(r, righe.length)) { r.usa = false; r.nota = "c'è già"; }
        else if (x.ripete) r.nota = "si ripete: presa solo la prima data";
        righe.push(r);
      });
      if (!righe.length) righe.push(vuota());
      var pezzi = [future.length === 1 ? "Trovata 1 data." : "Trovate " + future.length + " date."];
      if (passate) pezzi.push(passate === 1 ? "Una era già passata e l'ho lasciata fuori." : passate + " erano già passate e le ho lasciate fuori.");
      if (troppe) pezzi.push("Ne mostro solo le prime 300.");
      pezzi.push("Togli la spunta a quelle che non ti servono.");
      esito(pezzi.join(" "));
      disegnaRighe();
    }).catch(function () { esito("Non riesco a leggere questo file."); });
  };
  disegnaRighe();
}

/* --- Scadenze settimanali --- */

function prossimaRicorrenza(s) {
  var dopo = s.data > oggiISO() ? s.data : oggiISO();
  var d = inData(s.ricorre.base || s.data);
  var passo = s.ricorre.ogni || 7;
  function iso(x) {
    return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
  }
  while (iso(d) <= dopo) d.setDate(d.getDate() + passo);
  return iso(d);
}

/* --- Aggiornamento quando i dati cambiano fuori dalla pagina --- */

function controllaRevisione() {
  if (!stato.dati || stato.inSalvataggio || stato.daSalvare || stato.bloccato) return;
  if ($("finestra").open) return;
  var attivo = document.activeElement;
  if (attivo && (attivo.tagName === "INPUT" || attivo.tagName === "TEXTAREA")) return; // non disturbo chi scrive
  if (!sulMac) {
    var rev = revNelBrowser();
    if (rev !== null && rev !== stato.dati.rev) carica();
    return;
  }
  fetch("/api/stato", { cache: "no-store" })
    .then(function (r) { return r.json(); })
    .then(function (j) { if (j.rev != null && j.rev !== stato.dati.rev) carica(); })
    .catch(function () {});
}

/* --- Impostazioni --- */

/* Testo grande: la scelta sta nelle impostazioni (così va anche nelle copie),
   e una copia resta nel browser perché prima.js la applichi subito all'apertura */
/* Le tavolozze: carta, inchiostro e un solo accento. I colori sono in stile.css. */
var TAVOLOZZE = [
  ["carta", "Carta", "carta da erbario e verde foglia", ["#f5f0e4", "#2a251f", "#4d6a3c"]],
  ["muschio", "Muschio", "il sottobosco dopo la pioggia", ["#eef0e5", "#22291e", "#4f6b3d"]],
  ["lago", "Lago", "l'acqua ferma di un lago di montagna", ["#edf1f0", "#1e2a2e", "#376670"]],
  ["duna", "Duna", "la luce del tardo pomeriggio", ["#f6eee2", "#2f271e", "#8a5f2c"]],
  ["erica", "Erica", "la brughiera in fiore", ["#f2eff3", "#29242d", "#5f5590"]]
];
function tavolozzaScelta() {
  var t = stato.dati && stato.dati.impostazioni && stato.dati.impostazioni.tavolozza;
  return TAVOLOZZE.some(function (x) { return x[0] === t; }) ? t : "carta";
}
function applicaTavolozza(t) {
  t = t || tavolozzaScelta();
  var html = document.documentElement;
  TAVOLOZZE.forEach(function (x) { html.classList.toggle("tavolozza-" + x[0], x[0] === t && t !== "carta"); });
  try { localStorage.setItem("pando-tavolozza", t); } catch (e) { /* va bene lo stesso */ }
}

function applicaTestoGrande() {
  var si = !!(stato.dati.impostazioni && stato.dati.impostazioni.testoGrande);
  document.documentElement.classList.toggle("testo-grande", si);
  $("testo-grande").textContent = si ? "Aa testo normale" : "Aa testo più grande";
  $("testo-grande").setAttribute("aria-pressed", String(si));
  try { localStorage.setItem("pando-testo-grande", si ? "1" : "0"); } catch (e) { /* va bene lo stesso */ }
}

/* Le parti delle Impostazioni che servono solo con il programma del Mac */
function partiDelMac(imp) {
  return (
    '<div class="campo"><label class="spunte"><span style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="promemoria"' + (imp.promemoria ? " checked" : "") + "> promemoria delle scadenze</span></label></div>" +
    '<p class="aiuto">Al massimo due cenni per scadenza, di giorno, in una finestrella che sparisce da sola.</p>' +
    '<div class="campo"><label class="spunte"><span style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="pagina"' + (imp.paginaOgniGiorno ? " checked" : "") + "> apri questa pagina la prima volta di ogni giorno</span></label></div>"
  );
}

/* La copia di sicurezza: sul Mac la prepara il programma, nel browser la pagina stessa */
function sezioneCopia(imp, scelteCopia) {
  var dove = sulMac ? "su " + parole.questo : "su questo computer";
  return (
    '<h3 style="font-size:17px;margin-top:18px" id="titolo-copia">I tuoi dati e le copie</h3>' +
    '<p class="aiuto" style="margin-top:4px">I tuoi dati restano qui, ' + dove + '. Non vanno su internet e nessuno li vede.</p>' +
    '<p class="aiuto">Per stare tranquilli, ogni tanto salva una copia: è un file che il browser scarica, e che puoi tenere dove vuoi, per esempio in una chiavetta o in uno spazio online (iCloud Drive, Google Drive, OneDrive, Dropbox o kDrive). Con quel file ritrovi tutto, anche su un altro computer.</p>' +
    (sulMac ? "" : '<p class="didascalia" id="stato-memoria" style="margin:0 0 8px"></p>') +
    '<p style="display:flex;gap:18px;flex-wrap:wrap;margin:0 0 6px">' +
    (sulMac ? '<a class="pulsante pulsante-copia" href="/api/esporta" download id="esporta">Salva una copia sul computer</a>'
      : '<button type="button" class="pulsante pulsante-copia" id="esporta">Salva una copia sul computer</button>') +
    '<button type="button" class="pulsante pulsante-copia" id="riprendi">Rimetti i dati da una copia salvata</button></p>' +
    '<p class="fatto-copia" id="fatto-copia" aria-live="polite" hidden></p>' +
    '<p class="aiuto" style="margin:0 0 6px">Rimettendo i dati da una copia, quelli di adesso vengono prima salvati in un file a parte.</p>' +
    '<input type="file" id="file-copia" accept=".json,application/json" hidden>' +
    '<p class="didascalia" id="stato-copia" style="margin:0 0 10px"></p>' +
    (sulMac ? "" : sezioneCopiaAutomatica()) +
    '<label class="campo"><span>Ricordami di salvare una copia</span><select name="copiaOgni">' + scelteCopia.map(function (c) {
      return '<option value="' + c[0] + '"' + (c[0] === +imp.copiaOgni ? " selected" : "") + ">" + c[1] + "</option>";
    }).join("") + "</select></label>"
  );
}
function sezioneMac() {
  return (
    '<h3 style="font-size:17px;margin-top:18px">Pando ' + parole.sul + '</h3>' +
    '<div class="campo" style="margin-bottom:4px"><label class="spunte"><span style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="avvio-mac" disabled> accendi Pando quando accendi ' + parole.il + '</span></label></div>' +
    '<p class="aiuto" id="stato-avvio" style="margin:0 0 8px"></p>' +
    '<p style="display:flex;gap:18px;flex-wrap:wrap;margin:0"><button type="button" class="link" id="spegni">Spegni Pando adesso</button>' +
    '<button type="button" class="link" id="togli-pando">Togli Pando ' + parole.dal + '</button></p>'
  );
}

function finestraImpostazioni() {
  var imp = Object.assign({ promemoria: true, paginaOgniGiorno: true, copiaOgni: 30 }, stato.dati.impostazioni || {});
  var scelteCopia = [[14, "ogni due settimane"], [30, "ogni mese"], [90, "ogni tre mesi"], [0, "mai"]];
  apriFinestra(
    "<h3>Impostazioni</h3>" +
    '<h3 style="font-size:17px;margin-top:10px">Lettura</h3>' +
    '<div class="campo" style="margin-bottom:4px"><label class="spunte"><span style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="testoGrande"' + (imp.testoGrande ? " checked" : "") + "> testo grande</span></label></div>" +
    '<p class="aiuto" style="margin:0 0 8px">Tutta la pagina un po\' più grande, per leggere con comodo. Lo trovi anche in alto, accanto alla musica.</p>' +
    sezioneCopia(imp, scelteCopia) +
    '<h3 style="font-size:17px;margin-top:18px">Promemoria</h3>' +
    (sulMac ? partiDelMac(imp)
      : '<div class="campo"><label class="spunte"><span style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="promemoria"' + (imp.promemoria ? " checked" : "") + "> ricordami le scadenze quando apro Pando</span></label></div>" +
        '<p class="aiuto">Se una scadenza è oggi o domani, un cenno in cima alla pagina, una volta al giorno.</p>') +
    '<h3 style="font-size:17px;margin-top:18px">Colori</h3><div class="tavolozze">' + TAVOLOZZE.map(function (t) {
      return '<label class="tavolozza"><input type="radio" name="tavolozza" value="' + t[0] + '"' + (t[0] === tavolozzaScelta() ? " checked" : "") + ">" +
        '<span class="campione-tavolozza" aria-hidden="true">' + t[3].map(function (c) { return '<i style="background:' + c + '"></i>'; }).join("") + "</span>" +
        "<span><b>" + t[1] + '</b><span class="didascalia" style="display:block;font-size:15px">' + t[2] + "</span></span></label>";
    }).join("") + "</div>" +
    '<div class="campo" style="margin-bottom:4px"><label class="spunte"><span style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="semeDelGiorno"' + (imp.semeDelGiorno === false ? "" : " checked") + "> seme del giorno</span></label></div>" +
    '<p class="aiuto" style="margin:0 0 8px">Sotto la data, una frase gentile su come vanno i tuoi giorni. Mai numeri, mai consigli.</p>' +

    (sulMac ? sezioneMac() : sezioneApp()) +
    '<div class="pulsanti"><div class="pulsanti-destra">' +
    '<button type="submit" class="pulsante" value="annulla" formnovalidate>Annulla</button>' +
    '<button type="submit" class="pulsante principale" value="salva">Salva le scelte</button></div></div>',
    function () {
      stato.dati.impostazioni = Object.assign({}, stato.dati.impostazioni || {}, {
        testoGrande: $("modulo").elements.testoGrande.checked,
        semeDelGiorno: $("modulo").elements.semeDelGiorno.checked,
        tavolozza: $("modulo").elements.tavolozza.value || "carta"
      });
      stato.dati.impostazioni.copiaOgni = parseInt(v("copiaOgni"), 10) || 0;
      if ($("modulo").elements.promemoria) stato.dati.impostazioni.promemoria = $("modulo").elements.promemoria.checked;
      if (sulMac) stato.dati.impostazioni.paginaOgniGiorno = $("modulo").elements.pagina.checked;
      applicaTavolozza();
      applicaTestoGrande();
      disegnaSemeDelGiorno();
      salva(); return true;
    }
  );

  // I colori si vedono subito mentre scegli; se chiudi senza salvare, torna quella di prima
  $("modulo").querySelectorAll('input[name="tavolozza"]').forEach(function (r) {
    r.onchange = function () { applicaTavolozza(r.value); };
  });
  $("finestra").addEventListener("close", function () { applicaTavolozza(); }, { once: true });
  $("riprendi").onclick = function () { $("file-copia").click(); };
  $("file-copia").onchange = function () {
    var file = this.files[0];
    this.value = "";
    if (file) riprendiDaCopia(file);
  };
  if (!sulMac) {
    if ($("installa")) $("installa").onclick = function () {
      var invito = invitoInstallazione;
      if (!invito) return;
      invito.prompt();
      invito.userChoice.then(function (scelta) {
        if (scelta.outcome === "accepted") { invitoInstallazione = null; chiudiFinestra(); }
      }).catch(function () {});
    };
    $("esporta").onclick = function () { var nome = esportaDalBrowser(); mostraStatoCopia(); copiaFatta(nome); };
    collegaCopiaAutomatica();
    mostraStatoCopia();
    return; // il resto parla con il programma del Mac
  }

  function leggiStato() {
    fetch("/api/stato", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var spunta = $("avvio-mac");
        if (!spunta) return;
        spunta.checked = !!j.avvioAutomatico;
        stato.cartellaDati = j.cartellaDati;
        if (!j.dallApp) {
          spunta.disabled = true;
          $("stato-avvio").textContent = "Si sceglie aprendo Pando dalla sua app.";
        } else if (!j.appAlSuoPosto) {
          spunta.disabled = true;
          $("stato-avvio").textContent = "Prima sposta Pando nella cartella Applicazioni e riaprilo da lì.";
        } else {
          spunta.disabled = false;
          $("stato-avvio").textContent = "";
        }
        $("stato-copia").textContent = j.ultimaCopia
          ? "Ultima copia salvata: " + testoTempoFa(j.ultimaCopia) + "."
          : "Non hai ancora salvato una copia.";
      })
      .catch(function () {});
  }
  leggiStato();

  $("esporta").onclick = function () { copiaFatta(""); setTimeout(leggiStato, 1500); };
  $("avvio-mac").onchange = function () {
    var spunta = this;
    fetch("/api/avvio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ attivo: spunta.checked }) })
      .then(function (r) { return r.json().then(function (j) { return { r: r, j: j }; }); })
      .then(function (x) {
        if (!x.r.ok) { alert(x.j.errore || "Non ci sono riuscito."); spunta.checked = !spunta.checked; return; }
        $("stato-avvio").textContent = x.j.avvioAutomatico ? "Dal prossimo accesso Pando si accende da solo con " + parole.il + "." : "Pando non si accenderà più da solo.";
      })
      .catch(function () { spunta.checked = !spunta.checked; });
  };
  $("togli-pando").onclick = finestraTogliPando;
  $("spegni").onclick = function () {
    if (!confirm("Spengo Pando? I promemoria si fermano finché non lo riaccendi" + (suLinux ? "." : " o riaccendi il Mac."))) return;
    fetch("/api/spegni", { method: "POST" }).then(function () {
      chiudiFinestra();
      mostraAvviso("Pando è spento. Per riaccenderlo, clic sull’icona di Pando.");
    });
  };
}

/* Togliere Pando dal Mac, senza lasciare niente in giro */
function finestraTogliPando() {
  apriFinestra(
    "<h3>Togliere Pando " + parole.dal + "</h3>" +
    "<p>Pando ha messo " + (suLinux ? "sul tuo computer" : "sul tuo Mac") + " solo queste cose:</p>" +
    '<ul style="margin:0 0 12px;padding-left:20px">' +
    (suLinux ? "<li>il programma Pando, installato con il pacchetto;</li>" : "<li>l'app Pando;</li>") +
    "<li>la cartella dei suoi dati" + (stato.cartellaDati ? ': <span class="didascalia" style="display:inline">' + esc(stato.cartellaDati) + "</span>" : "") + ";</li>" +
    "<li>se l'hai scelto, il piccolo file che lo accende con " + parole.il + ".</li></ul>" +
    '<p>Se vuoi tenere i tuoi progetti, prima <a class="link" href="/api/esporta" download>salva una copia</a>.</p>' +
    '<div class="campo"><label class="spunte"><span style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="dati"> togli anche i dati</span></label></div>' +
    '<p class="aiuto">I dati vanno nel Cestino: finché non lo svuoti, si possono ancora recuperare.</p>' +
    (suLinux ? "<p>Qui tolgo l'avvio automatico e, se vuoi, i dati. Il programma lo togli tu dal Terminale, con <code>sudo apt remove pando</code>.</p>"
    : "<p>Alla fine ti mostro l'app nel Finder: trascinala nel Cestino e Pando non lascia più niente.</p>") +
    '<div class="pulsanti"><div class="pulsanti-destra">' +
    '<button type="submit" class="pulsante" value="annulla" formnovalidate>Annulla</button>' +
    '<button type="submit" class="pulsante principale" value="salva">Togli Pando</button></div></div>',
    function () {
      var anche = $("modulo").elements.dati.checked;
      if (anche && !confirm("Tolgo anche i tuoi dati? Vanno nel Cestino.")) return false;
      fetch("/api/togli", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dati: anche }) })
        .then(function (r) { return r.json().then(function (j) { return { r: r, j: j }; }); })
        .then(function (x) {
          if (!x.r.ok) { alert(x.j.errore || "Non ci sono riuscito."); return; }
          stato.bloccato = true;
          mostraAvviso(suLinux
            ? "Fatto, e Pando è spento. Ultimo passo: apri il Terminale e scrivi sudo apt remove pando. Poi puoi chiudere questa pagina."
            : "Pando è stato tolto. Ultimo passo: trascina l'app Pando nel Cestino, dalla finestra del Finder che si è aperta. Poi puoi chiudere questa pagina.");
        })
        .catch(function () { alert("Il programma di Pando sembra spento."); });
      return true;
    }
  );
}

/* Riprende i dati da una copia. I dati di adesso non si perdono:
   sul Mac il programma li mette da parte in un file, nel browser si scaricano prima nei Download. */
function riprendiDaCopia(file) {
  if (file.size > 5 * 1024 * 1024) { alert("Questo file è troppo grande per essere una copia di Pando."); return; }
  testoDelFile(file).then(function (testo) {
    var copia;
    try { copia = JSON.parse(testo); } catch (e) { alert("Questo file non sembra una copia di Pando."); return; }
    if (!datiValidi(copia)) { alert("Questo file non sembra una copia di Pando."); return; }
    var conta = function (n, uno, tanti) { return n === 1 ? "1 " + uno : n + " " + tanti; };
    var quanti = conta(copia.progetti.length, "progetto", "progetti") + ", " + conta(copia.scadenze.length, "scadenza", "scadenze");
    if (!sulMac) {
      // La conferma è un clic dentro Pando, non un confirm(): così il browser scarica subito
      // la copia di sicurezza, senza fermarla a chiedere il permesso.
      var daParte = "pando-prima-del-ripristino-" + oggiISO() + ".json";
      apriFinestra(
        "<h3>Rimettere i dati da una copia salvata?</h3>" +
        "<p>La copia «" + esc(file.name) + "» contiene " + esc(quanti.replace(", ", " e ")) + ".</p>" +
        '<ol class="due-passi">' +
        "<li>Prima salvo i dati di adesso in un file di sicurezza, «" + esc(daParte) + "». Se il browser ti chiede dove metterlo, salvalo dove vuoi: serve solo se cambi idea.</li>" +
        "<li>Poi rimetto i dati dalla copia che hai scelto.</li></ol>" +
        '<div class="pulsanti"><span></span><div class="pulsanti-destra">' +
        '<button type="submit" class="pulsante" value="annulla">Annulla</button>' +
        '<button type="submit" class="pulsante principale" value="salva">Salva e rimetti</button></div></div>',
        function () { return riprendiNelBrowser(copia, daParte); }
      );
      return;
    }
    if (!confirm("Rimetto i dati dalla copia «" + file.name + "» (" + quanti + ")?\n\n" +
      "Quelli di adesso non si perdono: li metto da parte in un file nella cartella «dati» di Pando.")) return;
    fetch("/api/ripristina", { method: "POST", headers: { "Content-Type": "application/json" }, body: testo })
      .then(function (r) { return r.json().then(function (j) { return { r: r, j: j }; }); })
      .then(function (x) {
        if (!x.r.ok) { alert(x.j.errore || "Non sono riuscito a riprendere i dati."); return; }
        chiudiFinestra();
        carica();
        mostraAvviso("Ho rimesso i dati dalla copia. Quelli di prima sono messi da parte, accanto ai dati di Pando, nel file " + x.j.daParte + ".", null, null, "info");
      })
      .catch(function () { alert("Il programma di Pando sembra spento."); });
  });
}

/* Nel browser: scarica i dati di adesso, poi mette al loro posto quelli della copia */
function riprendiNelBrowser(copia, daParte) {
  try {
    scaricaTesto(localStorage.getItem(CHIAVE_DATI) || JSON.stringify(stato.dati), daParte);
    var attuale = localStorage.getItem(CHIAVE_DATI);
    copia.rev = (parseInt(revNelBrowser(), 10) || 0) + 1;
    var nuovo = JSON.stringify(copia);
    if (attuale !== null) localStorage.setItem(CHIAVE_PRIMA, attuale);
    localStorage.setItem(CHIAVE_DATI, nuovo);
    if (localStorage.getItem(CHIAVE_DATI) !== nuovo) throw new Error("il browser non ha tenuto i dati");
  } catch (e) {
    alert("Non sono riuscito a riprendere i dati (" + e.message + "). Quelli di prima sono ancora qui.");
    return;
  }
  chiudiFinestra();
  carica();
  mostraAvviso("Ho rimesso i dati dalla copia. Quelli di prima sono salvati a parte, nel file «" + daParte + "».", null, null, "info");
}

/* La stessa prova di forma che fa il programma del Mac prima di salvare:
   niente colori o link strani che la pagina potrebbe eseguire. */
function datiValidi(d) {
  var elenchi = ["ambiti", "progetti", "scadenze", "nati", "idee"];
  var oggetto = function (x) { return !!x && typeof x === "object" && !Array.isArray(x); };
  var elencoDiOggetti = function (x) { return Array.isArray(x) && x.every(oggetto); };
  if (!oggetto(d)) return false;
  if (!elenchi.every(function (k) { return elencoDiOggetti(d[k]); })) return false;
  if (!d.ambiti.every(function (a) {
    return (!("colore" in a) || /^#[0-9a-fA-F]{6}$/.test(String(a.colore))) &&
      (a.tipiData === undefined || elencoDiOggetti(a.tipiData));
  })) return false;
  if (!d.scadenze.every(function (x) { return x.tappe === undefined || elencoDiOggetti(x.tappe); })) return false;
  return d.progetti.every(function (p) {
    var punt = p.puntatori || [];
    return Array.isArray(punt) && punt.every(function (x) {
      if (!oggetto(x) || ["mac", "link", "cartella"].indexOf(x.tipo) === -1) return false;
      return x.tipo !== "link" || /^https?:\/\//i.test(String(x.indirizzo || ""));
    });
  });
}

/* Fa scaricare un testo come file, nella cartella Download */
function scaricaTesto(testo, nome) {
  var url = URL.createObjectURL(new Blob([testo], { type: "application/json" }));
  var a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
}

/* ---------- La copia nel browser ----------
   Le date delle copie stanno nel browser, come sul Mac stanno nel file locale del programma:
   non viaggiano con i dati, perché valgono per questo computer. */
var CHIAVE_COPIE = "pando-copie";
var GIORNI_TRA_AVVISI_COPIA = 7; // come sul Mac: al massimo un cenno a settimana

function statoCopie() {
  try { return JSON.parse(localStorage.getItem(CHIAVE_COPIE)) || {}; } catch (e) { return {}; }
}
function cambiaStatoCopie(cambi) {
  try { localStorage.setItem(CHIAVE_COPIE, JSON.stringify(Object.assign(statoCopie(), cambi))); } catch (e) { /* pazienza */ }
}

function esportaDalBrowser() {
  var testo = localStorage.getItem(CHIAVE_DATI) || JSON.stringify(stato.dati);
  var nome = "pando-copia-" + oggiISO() + ".json";
  scaricaTesto(testo, nome);
  cambiaStatoCopie({ ultimaEsportazione: oggiISO() });
  return nome;
}

/* Dopo il salvataggio, una riga ben visibile: il browser può aver chiesto dove metterla, quindi si dice solo il nome */
function copiaFatta(nome) {
  var e = $("fatto-copia");
  if (!e) return;
  e.innerHTML = "<b>Fatto: copia salvata" + (nome ? ", nel file " + esc(nome) : "") + ".</b> La trovi dove il browser mette i file scaricati.";
  e.hidden = false;
}

function mostraStatoCopia() {
  var ultima = statoCopie().ultimaEsportazione;
  if ($("stato-copia")) {
    $("stato-copia").textContent = ultima
      ? "Ultima copia salvata: " + testoTempoFa(ultima) + "."
      : "Non hai ancora salvato una copia.";
  }
  var memoria = $("stato-memoria");
  if (!memoria) return;
  if (!navigator.storage || !navigator.storage.persisted) { memoria.textContent = ""; return; }
  navigator.storage.persisted().then(function (si) {
    memoria.textContent = si
      ? "Il browser ha promesso di tenere questi dati: non li cancella da solo."
      : "Una copia ogni tanto ti mette al riparo dagli imprevisti, per esempio se un giorno cancelli i dati del browser.";
  }).catch(function () {});
}

/* Chiede al browser di non cancellare i dati di Pando per fare spazio.
   Alcuni browser dicono sì da soli, altri lo chiedono a te, altri decidono loro. */
function chiediDiTenereIDati() {
  if (sulMac || !navigator.storage || !navigator.storage.persist) return;
  navigator.storage.persisted().then(function (gia) {
    if (!gia) return navigator.storage.persist();
  }).catch(function () {});
}

/* Raro, come sul Mac: solo se è passato il tempo scelto dall'ultima copia, e mai più di una volta a settimana */
function ricordaLaCopia() {
  if (sulMac || !stato.dati) return;
  var d = stato.dati;
  var ogni = (d.impostazioni && d.impostazioni.copiaOgni !== undefined) ? +d.impostazioni.copiaOgni : 30;
  if (!ogni) return;
  if (!(d.progetti.length || d.scadenze.length || d.idee.length || d.nati.length)) return; // niente da mettere al sicuro
  var oggi = oggiISO();
  var st = statoCopie();
  var riferimento = st.ultimaEsportazione || st.inizioCopie;
  if (!riferimento) { cambiaStatoCopie({ inizioCopie: oggi }); return; } // si comincia a contare da oggi
  if (giorniFra(riferimento, oggi) < ogni) return;
  if (st.ultimoAvvisoCopia && giorniFra(st.ultimoAvvisoCopia, oggi) < GIORNI_TRA_AVVISI_COPIA) return;
  if (!$("avviso").hidden) return; // non si copre un altro avviso
  cambiaStatoCopie({ ultimoAvvisoCopia: oggi });
  mostraAvviso("È passato un po' dall'ultima copia dei tuoi dati. Vuoi salvarne una adesso?", "Salva una copia", function () {
    nascondiAvviso();
    esportaDalBrowser(); // un clic solo: il file arriva nella cartella Download
  }, "info");
}

/* ---------- Gli escamotage del browser ----------
   Il browser non guarda le cartelle e non lavora a pagina chiusa. Allora:
   - un cenno delle scadenze vicine quando apri Pando;
   - una copia automatica al giorno in una cartella scelta da te (Chrome ed Edge);
   - le Orme dei file da cartelle scelte a mano (Chrome ed Edge).
   Le cartelle scelte restano in questo browser (IndexedDB), non nei dati: valgono solo qui. */

function cennoScadenze() {
  var d = stato.dati;
  if (!d || (d.impostazioni && d.impostazioni.promemoria === false)) return;
  var oggi = oggiISO();
  try { if (localStorage.getItem("pando-cenno") === oggi) return; } catch (e) { return; }
  var vicine = d.scadenze.filter(function (s) {
    if (s.fatta || !s.data) return false;
    var g = giorniDaOggi(s.data);
    return g >= 0 && g <= 1;
  }).sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : 0; });
  if (!vicine.length || !$("avviso").hidden) return;
  var parti = vicine.slice(0, 2).map(function (s) {
    return (giorniDaOggi(s.data) === 0 ? "oggi" : "domani") + " «" + s.titolo + "»";
  });
  try { localStorage.setItem("pando-cenno", oggi); } catch (e) { /* pazienza */ }
  mostraAvviso("Da ricordare: " + parti.join(", ") + (vicine.length > 2 ? ", e qualcos'altro in arrivo." : "."), "Va bene", nascondiAvviso, "info");
}

/* La memoria delle cartelle scelte */
function dbCartelle() {
  return new Promise(function (ok, no) {
    var r = indexedDB.open("pando-cartelle", 1);
    r.onupgradeneeded = function () { r.result.createObjectStore("cartelle"); };
    r.onsuccess = function () { ok(r.result); };
    r.onerror = function () { no(r.error); };
  });
}
function operaCartelle(modo, fai) {
  return dbCartelle().then(function (db) {
    return new Promise(function (ok, no) {
      var t = db.transaction("cartelle", modo);
      var r = fai(t.objectStore("cartelle"));
      t.oncomplete = function () { ok(r.result); };
      t.onerror = function () { no(t.error); };
    });
  });
}
function leggiCartella(chiave) {
  if (!window.indexedDB) return Promise.resolve(null);
  return operaCartelle("readonly", function (o) { return o.get(chiave); }).catch(function () { return null; });
}
function salvaCartella(chiave, cartella) { return operaCartelle("readwrite", function (o) { return o.put(cartella, chiave); }); }
function togliCartella(chiave) { return operaCartelle("readwrite", function (o) { return o.delete(chiave); }).catch(function () {}); }

/* Il permesso del browser per una cartella. Chiederlo si può solo dopo un tuo clic. */
function permessoCartella(chiave, scrittura, chiedi) {
  return leggiCartella(chiave).then(function (c) {
    if (!c || !c.queryPermission) return false;
    var modo = { mode: scrittura ? "readwrite" : "read" };
    return c.queryPermission(modo).then(function (s) {
      if (s === "granted") return true;
      if (!chiedi) return false;
      return c.requestPermission(modo).then(function (x) { return x === "granted"; });
    });
  }).catch(function () { return false; });
}

/* --- La copia automatica: una al giorno, una per giorno della settimana, così ne restano sette --- */
var NOMI_GIORNI = ["domenica", "lunedi", "martedi", "mercoledi", "giovedi", "venerdi", "sabato"];

function copiaAutomatica(chiedi) {
  if (sulMac || !window.showDirectoryPicker || !stato.dati) return Promise.resolve("nessuna");
  var oggi = oggiISO();
  if (!chiedi && statoCopie().ultimaAutomatica === oggi) return Promise.resolve("gia");
  return leggiCartella("copie").then(function (cartella) {
    if (!cartella) return "nessuna";
    return permessoCartella("copie", true, chiedi).then(function (ok) {
      if (!ok) return "permesso";
      var nome = "pando-copia-" + NOMI_GIORNI[new Date().getDay()] + ".json";
      var testo = localStorage.getItem(CHIAVE_DATI) || JSON.stringify(stato.dati);
      return cartella.getFileHandle(nome, { create: true })
        .then(function (f) { return f.createWritable(); })
        .then(function (w) { return w.write(testo).then(function () { return w.close(); }); })
        .then(function () {
          cambiaStatoCopie({ ultimaAutomatica: oggi, ultimaEsportazione: oggi });
          return "fatta";
        });
    });
  }).catch(function () { return "errore"; });
}

function sezioneCopiaAutomatica() {
  if (!window.showDirectoryPicker) {
    return '<p class="aiuto" style="margin:4px 0 8px">In Chrome ed Edge Pando può anche fare da solo una copia al giorno, in una cartella che scegli tu.</p>';
  }
  return '<p style="margin:10px 0 2px">Copia automatica</p>' +
    '<p class="aiuto" style="margin:0 0 4px">Scegli una cartella, per esempio una che si sincronizza online (iCloud Drive, Google Drive, OneDrive, Dropbox o kDrive), e Pando ci salva da solo una copia al giorno. Ne tiene sette, una per ogni giorno della settimana, e le rinnova.</p>' +
    '<p class="didascalia" id="stato-auto" style="margin:0 0 4px"></p>' +
    '<p style="display:flex;gap:18px;flex-wrap:wrap;margin:0 0 8px"><button type="button" class="link" id="scegli-copie">Scegli la cartella</button>' +
    '<button type="button" class="link" id="permetti-copie" hidden>Permetti</button>' +
    '<button type="button" class="link" id="smetti-copie" hidden>Smetti</button></p>';
}

function collegaCopiaAutomatica() {
  if (!$("scegli-copie")) return;
  function aggiorna() {
    leggiCartella("copie").then(function (c) {
      if (!$("stato-auto")) return;
      if (!c) {
        $("stato-auto").textContent = "";
        $("scegli-copie").textContent = "Scegli la cartella";
        $("smetti-copie").hidden = true; $("permetti-copie").hidden = true;
        return;
      }
      $("scegli-copie").textContent = "Cambia cartella";
      $("smetti-copie").hidden = false;
      permessoCartella("copie", true, false).then(function (ok) {
        var ultima = statoCopie().ultimaAutomatica;
        $("permetti-copie").hidden = ok;
        $("stato-auto").textContent = "Cartella «" + c.name + "». " + (ok
          ? (ultima ? "Ultima copia automatica: " + testoTempoFa(ultima) + "." : "")
          : "Il browser aspetta il tuo permesso per scriverci.");
      });
    });
  }
  aggiorna();
  $("scegli-copie").onclick = function () {
    window.showDirectoryPicker({ id: "pando-copie", mode: "readwrite", startIn: "documents" })
      .then(function (c) { return salvaCartella("copie", c); })
      .then(function () { return copiaAutomatica(true); })
      .then(function () { aggiorna(); mostraStatoCopia(); })
      .catch(function (e) { if (!e || e.name !== "AbortError") alert("Non sono riuscito a usare questa cartella."); });
  };
  $("permetti-copie").onclick = function () {
    copiaAutomatica(true).then(function () { aggiorna(); mostraStatoCopia(); });
  };
  $("smetti-copie").onclick = function () {
    togliCartella("copie").then(aggiorna);
  };
}

/* --- Le Orme dei file da cartelle scelte nel browser ---
   Come sul Mac: solo le date di modifica, salta i file nascosti, si ferma se la cartella è enorme. */
function isoConOra(ms) {
  var d = new Date(ms);
  var due = function (n) { return (n < 10 ? "0" : "") + n; };
  return isoDa(d) + "T" + due(d.getHours()) + ":" + due(d.getMinutes());
}

async function ultimaModificaCartella(cartella) {
  var piuRecente = 0, viste = 0, inizio = Date.now(), parziale = false;
  var daVedere = [[cartella, 0]];
  while (daVedere.length) {
    var corrente = daVedere.pop();
    try {
      for await (var voce of corrente[0].values()) {
        if (voce.name.charAt(0) === ".") continue;
        viste += 1;
        if (viste > 20000 || Date.now() - inizio > 4000) { parziale = true; daVedere = []; break; }
        if (voce.kind === "file") {
          try { var f = await voce.getFile(); if (f.lastModified > piuRecente) piuRecente = f.lastModified; } catch (e) { /* si salta */ }
        } else if (corrente[1] < 12) {
          daVedere.push([voce, corrente[1] + 1]);
        }
      }
    } catch (e) { /* una sottocartella che non si legge: si va avanti */ }
  }
  piuRecente = Math.min(piuRecente, Date.now()); // una data nel futuro non conta
  return { stato: parziale ? "parziale" : "ok", ultima: piuRecente ? isoConOra(piuRecente) : null };
}

/* Legge le date di tutte le cartelle scelte. Restituisce true se qualcuna aspetta il permesso. */
var inLettura = false;
function leggiCartelleScelte() {
  if (sulMac || !stato.dati || !window.showDirectoryPicker || inLettura) return Promise.resolve(false);
  var cartelle = [];
  stato.dati.progetti.forEach(function (p) {
    (p.puntatori || []).forEach(function (x) { if (x.tipo === "cartella") cartelle.push(x); });
  });
  if (!cartelle.length) return Promise.resolve(false);
  inLettura = true;
  var prima = JSON.stringify(stato.attivita);
  var inAttesa = false;
  return cartelle.reduce(function (catena, x) {
    return catena.then(function () {
      var chiave = "cartella:" + x.id;
      return leggiCartella("punt:" + x.id).then(function (c) {
        if (!c) { stato.attivita[chiave] = { stato: "altrove", ultima: null }; return; }
        return permessoCartella("punt:" + x.id, false, false).then(function (ok) {
          if (!ok) { inAttesa = true; stato.attivita[chiave] = { stato: "attesa", ultima: null }; return; }
          return ultimaModificaCartella(c).then(function (a) { stato.attivita[chiave] = a; });
        });
      });
    });
  }, Promise.resolve()).then(function () {
    inLettura = false;
    if (JSON.stringify(stato.attivita) !== prima) ridisegnaSeLibero();
    return inAttesa;
  }, function () { inLettura = false; return inAttesa; });
}

function ridisegnaSeLibero() {
  if ($("finestra").open) return;
  var attivo = document.activeElement;
  if (attivo && (attivo.tagName === "INPUT" || attivo.tagName === "TEXTAREA")) return;
  disegna();
}

function mostraStatoCartelle(puntatori) {
  puntatori.filter(function (x) { return x.tipo === "cartella"; }).forEach(function (x) {
    var riga = document.querySelector('[data-puntatore="' + CSS.escape(String(x.id)) + '"]');
    if (!riga) return;
    var a = stato.attivita["cartella:" + x.id];
    var testo = "";
    if (!window.showDirectoryPicker) testo = "questo browser non sa guardare le cartelle: le Orme dei file vanno in Chrome o in Edge";
    else if (a && a.stato === "altrove") testo = "scelta in un altro browser o computer: per vederla qui, modifica e scegli di nuovo la cartella";
    else if (a && a.stato === "attesa") testo = "il browser chiede il permesso ogni volta che lo riapri: è normale, basta un clic su «permetti»";
    else testo = testoAttivitaPuntatore(a);
    riga.querySelector(".puntatore-stato").textContent = testo;
    var b = riga.querySelector('[data-azione="permetti"]');
    if (b) b.hidden = !(a && a.stato === "attesa");
  });
}

/* Un avviso solo, una volta al giorno, se una cartella aspetta il tuo permesso */
function avvisoPermessi() {
  var oggi = oggiISO();
  try { if (localStorage.getItem("pando-permessi") === oggi) return; } catch (e) { return; }
  if (!$("avviso").hidden) return;
  try { localStorage.setItem("pando-permessi", oggi); } catch (e) { /* pazienza */ }
  mostraAvviso("Ciao di nuovo. Per sicurezza, il browser chiede il permesso per le cartelle ogni volta che lo riapri: è normale. Con un clic Pando riprende a salvare le copie e a guardare le Orme dei file.", "Permetti", function () {
    nascondiAvviso();
    var chiavi = ["copie"];
    stato.dati.progetti.forEach(function (p) {
      (p.puntatori || []).forEach(function (x) { if (x.tipo === "cartella") chiavi.push("punt:" + x.id); });
    });
    chiavi.reduce(function (catena, k) {
      return catena.then(function () { return permessoCartella(k, k === "copie", true); });
    }, Promise.resolve()).then(function () {
      copiaAutomatica(false);
      leggiCartelleScelte();
    });
  }, "info");
}

/* ---------- La guida ----------
   I testi stanno in guida.js. Si apre con la voce «Guida» in alto (#guida). */
/* Nella Guida le parole fra due trattini bassi, _così_, vanno in corsivo */
function corsivo(html) { return html.replace(/_([^_]+)_/g, "<em>$1</em>"); }

function disegnaGuida() {
  var vista = $("vista-guida");
  if (vista.getAttribute("data-pronta")) return; // il testo non cambia: si scrive una volta sola
  vista.innerHTML =
    '<p class="ritorno"><button type="button" class="link" id="torna-dalla-guida">&larr; Torna a Pando</button></p>' +
    '<article class="guida">' +
    "<h2>Guida</h2>" +
    '<nav class="indice-guida" aria-label="Capitoli della guida">' + GUIDA.map(function (c) {
      return '<button type="button" class="link" data-capitolo="' + esc(c.id) + '">' + esc(c.titolo) + "</button>";
    }).join("") + "</nav>" +
    GUIDA.map(function (c) {
      return '<section class="capitolo-guida" id="capitolo-' + esc(c.id) + '" aria-labelledby="titolo-' + esc(c.id) + '">' +
        '<h3 id="titolo-' + esc(c.id) + '">' +
        (c.icona ? '<svg class="ic icona-guida" aria-hidden="true"><use href="#' + esc(c.icona) + '"/></svg>' : "") +
        "<span>" + esc(c.titolo) + "</span></h3>" +
        '<p class="in-breve">In breve: ' + esc(c.breve) + "</p>" +
        c.testo.map(function (t) { return "<p>" + corsivo(esc(t)) + "</p>"; }).join("") +
        (c.firma ? '<p class="firma-guida">' + esc(c.firma) + "</p>" : "") +
        "</section>";
    }).join("") +
    "</article>";
  vista.setAttribute("data-pronta", "1");
  $("torna-dalla-guida").onclick = tornaACasa;
  vista.querySelectorAll("[data-capitolo]").forEach(function (b) {
    b.onclick = function () {
      var c = $("capitolo-" + b.getAttribute("data-capitolo"));
      if (c) c.scrollIntoView({ block: "start", behavior: "smooth" });
    };
  });
}

/* La prima volta, poche parole di benvenuto con la strada per la guida */
/* ---------- La scelta degli ambiti, alla prima apertura ---------- */

var CHIAVE_SCELTA_AMBITI = "pando-scelta-ambiti";
var AMBITI_DI_UNA_VOLTA = ["a1", "a2", "a3", "a4"]; // la partenza di prima del 2026-12-07

/* Gli ambiti spuntati in partenza, senza il segno «proposto» */
function ambitiProposti(elenco) {
  if (!Array.isArray(elenco)) return [];
  var proposti = elenco.filter(function (a) { return a && a.proposto; });
  return (proposti.length ? proposti : elenco).map(senzaProposto);
}

function senzaProposto(a) {
  var copia = JSON.parse(JSON.stringify(a));
  delete copia.proposto;
  return copia;
}

/* La scelta si propone solo nel browser, a un Pando ancora vuoto, una volta sola.
   Vale anche per chi aveva aperto Pando prima della lista nuova senza scriverci niente. */
function serveSceltaAmbiti(d) {
  if (sulMac) return false;
  if (d.progetti.length || d.scadenze.length || d.idee.length || d.nati.length) return false;
  var segno;
  try { segno = localStorage.getItem(CHIAVE_SCELTA_AMBITI); } catch (e) { return false; }
  if (segno === "da fare") return true;
  if (segno) return false;
  return d.ambiti.length > 0 && d.ambiti.every(function (a) { return AMBITI_DI_UNA_VOLTA.indexOf(a.id) !== -1; });
}

/* Ogni ambito tiene il suo colore se è ancora libero, altrimenti prende il primo libero.
   Quando i colori finiscono, si ricomincia. */
function coloriDiversi(ambiti) {
  var usati = [];
  return ambiti.map(function (a) {
    var liberi = COLORI.map(function (c) { return c[0]; }).filter(function (c) { return usati.indexOf(c) === -1; });
    if (!liberi.length) { usati = []; liberi = COLORI.map(function (c) { return c[0]; }); }
    if (liberi.indexOf(a.colore) === -1) a.colore = liberi[0];
    usati.push(a.colore);
    return a;
  });
}

function sceltaAmbiti(poi) {
  try { localStorage.setItem(CHIAVE_SCELTA_AMBITI, oggiISO()); } catch (e) { /* va bene lo stesso */ }
  fetch("partenza-esempio.json", { cache: "no-store" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .catch(function () { return null; })
    .then(function (p) {
      if (!p || !Array.isArray(p.ambiti) || !p.ambiti.length) { poi(); return; }
      var d = stato.dati;
      var gia = d.ambiti.map(function (a) { return a.id; });
      var vecchi = d.ambiti.every(function (a) { return AMBITI_DI_UNA_VOLTA.indexOf(a.id) !== -1; });
      var spuntato = function (a) { return vecchi ? !!a.proposto : gia.indexOf(a.id) !== -1; };
      apriFinestra(
        "<h3>Di cosa ti occupi?</h3>" +
        '<p class="aiuto">Scegli gli ambiti che ti somigliano. Ognuno ha un colore e un\'icona, e dà ordine ai progetti e alle scadenze. ' +
        "Puoi cambiarli, aggiungerne altri o toglierli quando vuoi, dalla pagina Ambiti.</p>" +
        '<div class="scelta-icone scelta-ambiti">' + p.ambiti.map(function (a, i) {
          return '<label><input type="checkbox" name="ambito" value="' + i + '"' + (spuntato(a) ? " checked" : "") + ">" +
            '<svg class="icona-ambito" aria-hidden="true" style="--colore:' + esc(a.colore) + '"><use href="#ambito-' + esc(a.icona) + '"/></svg>' +
            esc(a.nome) + "</label>";
        }).join("") + "</div>" +
        '<div class="pulsanti"><span></span><div class="pulsanti-destra">' +
        '<button type="submit" class="pulsante principale" value="salva">Comincia</button></div></div>',
        function () {
          var scelti = Array.prototype.map.call($("modulo").querySelectorAll('input[name="ambito"]:checked'), function (x) {
            return p.ambiti[+x.value];
          });
          if (!scelti.length) { alert("Scegline almeno uno. Potrai cambiarlo quando vuoi."); return false; }
          d.ambiti = coloriDiversi(scelti.map(senzaProposto));
          if (vecchi && Array.isArray(p.tipi)) d.tipi = JSON.parse(JSON.stringify(p.tipi));
          salva(); disegna();
        }
      );
      $("finestra").classList.add("larga");
      $("finestra").addEventListener("close", function () { poi(); }, { once: true });
    });
}

function benvenuto() {
  try {
    if (localStorage.getItem("pando-benvenuto")) return;
    if (!$("avviso").hidden || location.hash) return;
    localStorage.setItem("pando-benvenuto", oggiISO());
  } catch (e) { return; }
  mostraAvviso("Questo è Pando. Se vuoi sapere com'è fatto e perché è nato, c'è la Guida.", "Apri la guida", function () {
    nascondiAvviso();
    location.hash = "#guida";
  }, "info");
}

/* ---------- Avvio ---------- */

$("nuovo-progetto").onclick = function () { moduloProgetto(null); };
// Passando dal largo allo stretto (o il contrario) la scritta del bosco cambia posto
window.addEventListener("resize", function () {
  if (!stato.dati) return;
  disegnaBosco();
  if (!$("vista-casa").hidden) sfumaBosco(); // ridisegnato, il bosco ricorda di nuovo cosa stai guardando
});
$("testo-grande").onclick = function () {
  if (!stato.dati) return;
  var imp = stato.dati.impostazioni = stato.dati.impostazioni || {};
  imp.testoGrande = !imp.testoGrande;
  applicaTestoGrande();
  salva();
};
$("primo-progetto").onclick = function () { moduloProgetto(null); };
$("prima-idea").onclick = function () { finestraIdee(); };
$("prima-scadenza").onclick = function () { moduloScadenza(null); };
$("nuova-scadenza").onclick = function () { moduloScadenza(null); };
$("nuovo-nato").onclick = function () { moduloNato(null); };
$("cronologia-nati").onclick = finestraCronologia;
$("apri-cassetto").onclick = function () { finestraIdee(); };
$("esci-focus").onclick = function () { scegliFocus("tutto"); };
$("nuovo-seme").onclick = function () { finestraIdee(legameDelFocus()); };
document.addEventListener("keydown", function (e) {
  if (e.key !== "Escape" || !inFocus() || $("finestra").open || location.hash) return;
  var t = e.target.tagName;
  if (t === "INPUT" || t === "TEXTAREA" || t === "SELECT") return;
  scegliFocus("tutto");
});
$("apri-ambiti").onclick = finestraAmbiti;
$("apri-date-fisse").onclick = finestraDateFisse;
$("apri-impostazioni").onclick = finestraImpostazioni;
$("apri-copie").onclick = finestraCopie;
window.addEventListener("hashchange", function () {
  disegna();
  window.scrollTo(0, 0);
  // Sul telefono la scheda di un progetto si apre dal suo nome: il bosco resta appena sopra
  var r = document.querySelector("#vista-progetto:not([hidden]) .ritorno");
  if (r && window.innerWidth < 560) window.scrollTo(0, r.getBoundingClientRect().top + window.scrollY - 8);
});

// Se la pagina resta aperta, a mezzanotte i conti dei giorni si aggiornano
setInterval(disegna, 10 * 60 * 1000);
document.addEventListener("visibilitychange", function () { if (!document.hidden) disegna(); });


// Se un promemoria sposta una scadenza, la pagina aperta si aggiorna da sola
setInterval(controllaRevisione, 20000);
setInterval(caricaAttivita, 20000);
setInterval(function () { leggiCartelleScelte(); }, 5 * 60 * 1000); // nel browser le cartelle si guardano più di rado

// Se un'altra finestra salva nel browser, questa se ne accorge subito
window.addEventListener("storage", function (e) { if (!sulMac && e.key === CHIAVE_DATI) controllaRevisione(); });

stato.focus = leggiFocus() || "tutto";
scopriModo().then(carica);
