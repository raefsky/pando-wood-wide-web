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
  ["#a0522d", "ruggine"],
  ["#5c5346", "seppia"]
];
var SCADENZE_IN_VISTA = 4;

/* Le icone degli ambiti (disegnate in index.html) */
var ICONE_AMBITO = [
  ["scuola", "lente sulla foglia"],
  ["podcast", "orecchio di mare"],
  ["musica", "uccello che canta"],
  ["app", "favo d'api"]
];

/* Etichette di partenza delle cinque fasi, per tipo di progetto.
   Si possono cambiare per ogni singolo progetto dalla sua pagina. */
var TIPI_PREDEFINITI = [
  { nome: "podcast", etichette: ["idea di puntata", "ricerca e fonti", "registrazione", "montaggio", "puntata uscita"] },
  { nome: "album", etichette: ["idea", "provini", "registrazione", "mix e master", "pubblicato"] },
  { nome: "brano", etichette: ["idea", "provino", "arrangiamento", "mix", "pubblicato"] },
  { nome: "app", etichette: ["idea", "prototipo", "sviluppo", "rifinitura e prove", "pubblicata"] },
  { nome: "scuola", etichette: ["idea", "preparazione", "stesura", "revisione", "consegnato"] }
];
var ETICHETTE_GENERICHE = ["idea", "primi passi", "costruzione", "rifinitura", "uscito"];

var stato = {
  dati: null,
  filtro: "tutto",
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

/* Cambia fase. Il passaggio a frutto finisce da solo in «Nato di recente». */
function cambiaFase(p, nuova) {
  var vecchia = p.fase;
  p.fase = nuova;
  if (nuova === "frutto" && vecchia !== "frutto") {
    stato.dati.nati.push({ id: nuovoId(), titolo: p.nome, data: oggiISO(), progetto: p.id });
  }
}

function toccatoOra(p) { p.ultimaAttivita = oggiISO(); }

/* L'ultima attività di un progetto: la più recente fra
   quella segnata qui nella pagina e le date di modifica delle sue cartelle sul Mac. */
function ultimaAttivitaDi(p) {
  var ultima = p.ultimaAttivita || "";
  (p.puntatori || []).forEach(function (x) {
    var a = x.tipo === "mac" && stato.attivita[x.indirizzo];
    if (a && a.ultima && a.ultima.slice(0, 10) > ultima) ultima = a.ultima.slice(0, 10);
  });
  return ultima;
}

function testoToccato(iso) {
  if (!iso) return "";
  var g = -giorniDaOggi(iso);
  if (g <= 0) return "toccato oggi";
  if (g === 1) return "toccato ieri";
  if (g < 7) return "toccato " + g + " giorni fa";
  return "fermo da " + g + " giorni";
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

function mostraAvviso(testo, bottone, azione) {
  var box = $("avviso");
  box.innerHTML = esc(testo) + (bottone ? ' <button type="button" class="pulsante">' + esc(bottone) + "</button>" : "");
  box.hidden = false;
  if (bottone) box.querySelector("button").onclick = azione;
}
function nascondiAvviso() { $("avviso").hidden = true; }

function carica() {
  fetch("/api/dati", { cache: "no-store" })
    .then(function (r) {
      if (!r.ok) return r.json().then(function (e) { throw new Error(e.errore || r.status); });
      return r.json();
    })
    .then(function (d) {
      stato.dati = d;
      stato.bloccato = false;
      ["ambiti", "progetti", "scadenze", "nati", "idee"].forEach(function (k) {
        if (!Array.isArray(d[k])) d[k] = [];
      });
      // Gli ambiti di partenza ricevono la loro icona, se non ne hanno già scelta una
      var iconePartenza = { a1: "scuola", a2: "podcast", a3: "musica", a4: "app" };
      d.ambiti.forEach(function (a) {
        if (a.icona === undefined && iconePartenza[a.id]) a.icona = iconePartenza[a.id];
      });
      if (!Array.isArray(d.tipi)) d.tipi = JSON.parse(JSON.stringify(TIPI_PREDEFINITI));
      nascondiAvviso();
      disegna();
      caricaAttivita();
    })
    .catch(function (e) {
      mostraAvviso("Non riesco a leggere i dati di Pando (" + e.message + "). Il programma è acceso?", "Riprova", carica);
    });
}

/* Salva tutto il file. Se un salvataggio è già in corso, si mette in coda. */
function salva() {
  if (stato.bloccato) return;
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
        nascondiAvviso();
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

/* Chiede al programma le date di modifica delle cartelle dei progetti.
   Se sono cambiate ridisegna, ma non mentre stai scrivendo. */
function caricaAttivita() {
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
  // Quale pagina mostrare: la casa o la scheda di un progetto
  var m = location.hash.match(/^#progetto\/(.+)$/);
  var p = m ? trovaProgetto(decodeURIComponent(m[1])) : null;
  $("vista-casa").hidden = !!p;
  $("vista-progetto").hidden = !p;
  if (p) { disegnaSchedaProgetto(p); return; }
  disegnaFiltri();
  disegnaProgetti();
  disegnaScadenze();
  disegnaNati();
}

function elencoFiltri() {
  var f = [["tutto", "tutto"], ["creare", "creare"], ["sistemare", "sistemare"]];
  stato.dati.ambiti.forEach(function (a) { f.push(["ambito:" + a.id, nomeBreve(a), a]); });
  return f;
}

function disegnaFiltri() {
  var filtri = elencoFiltri();
  if (!filtri.some(function (f) { return f[0] === stato.filtro; })) stato.filtro = "tutto";
  $("filtri").innerHTML = filtri.map(function (f) {
    return '<button type="button" class="filtro" data-f="' + esc(f[0]) + '" aria-pressed="' + (f[0] === stato.filtro) + '">' + (f[2] && f[2].icona ? iconaAmbito(f[2]).replace('role="img"', 'aria-hidden="true"') : "") + esc(f[1]) + "</button>";
  }).join("");
  $("filtri").querySelectorAll(".filtro").forEach(function (b) {
    b.onclick = function () { stato.filtro = b.getAttribute("data-f"); disegna(); };
  });
}

function passaIlFiltro(p) {
  var f = stato.filtro;
  if (f === "tutto") return true;
  if (f === "creare" || f === "sistemare") return (p.voglia || []).indexOf(f) > -1;
  return "ambito:" + p.ambito === f;
}

function perNome(a, b) { return a.nome.localeCompare(b.nome, "it", { sensitivity: "base" }); }

function disegnaProgetti() {
  var tutti = stato.dati.progetti.slice().sort(perNome);
  var vivi = tutti.filter(function (p) { return p.fase !== "frutto"; });
  var visibili = vivi.filter(passaIlFiltro);
  var box = $("progetti");

  if (!vivi.length) {
    box.innerHTML = '<p class="vuoto">Nessun progetto in crescita. Aggiungine uno quando ti va.</p>';
  } else if (!visibili.length) {
    box.innerHTML = '<p class="vuoto">Niente qui, per questo filtro.</p>';
  } else {
    box.innerHTML = visibili.map(function (p, i) {
      var a = trovaAmbito(p.ambito);
      var pezzi = ["Fig. " + (i + 1), p.fase + " (" + etichettaFase(p) + ")"];
      if (p.tipo) pezzi.push(p.tipo);
      var t = testoToccato(ultimaAttivitaDi(p));
      if (t) pezzi.push(t);
      return '<button type="button" class="riga-progetto" data-id="' + esc(p.id) + '"' +
        (a ? ' style="--colore-ambito:' + esc(a.colore) + '"' : "") + ">" +
        '<svg class="ic" aria-hidden="true"><use href="#' + esc(p.fase) + '"/></svg>' +
        "<span>" +
        '<span class="titolo-progetto" style="display:block">' + esc(p.nome) + "</span>" +
        '<span class="didascalia" style="display:block">' + esc(pezzi.join(", ")) + "</span>" +
        (p.prossimoPasso ? '<span class="prossimo" style="display:block"><b>Prossimo passo:</b> ' + esc(p.prossimoPasso) + "</span>" : "") +
        "</span>" + iconaAmbito(a) + "</button>";
    }).join("");
    box.querySelectorAll(".riga-progetto").forEach(function (b) {
      b.onclick = function () { apriProgetto(b.getAttribute("data-id")); };
    });
  }

  // I progetti arrivati a frutto: nascosti, raggiungibili con un clic
  var frutti = tutti.filter(function (p) { return p.fase === "frutto"; });
  var zona = $("a-frutto");
  if (!frutti.length) { zona.innerHTML = ""; return; }
  zona.innerHTML = '<div class="a-frutto"><button type="button" class="link" id="mostra-frutti">' +
    (stato.mostraFrutti ? "Nascondi i progetti a frutto" : "Progetti a frutto") + "</button>" +
    (stato.mostraFrutti ? "<ul>" + frutti.map(function (p) {
      return '<li><button type="button" class="link" data-id="' + esc(p.id) + '"><svg class="ic piccola"><use href="#frutto"/></svg>' + esc(p.nome) + "</button></li>";
    }).join("") + "</ul>" : "") + "</div>";
  $("mostra-frutti").onclick = function () { stato.mostraFrutti = !stato.mostraFrutti; disegnaProgetti(); };
  zona.querySelectorAll("li button").forEach(function (b) {
    b.onclick = function () { apriProgetto(b.getAttribute("data-id")); };
  });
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
  if (s.ricorre) pezzi.push("ogni settimana");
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
  var aperte = scadenzeAperte();
  var box = $("scadenze");
  if (!aperte.length) {
    box.innerHTML = '<p class="vuoto">Nessuna scadenza in vista.</p>';
  } else {
    box.innerHTML = aperte.slice(0, SCADENZE_IN_VISTA).map(rigaScadenza).join("");
    collegaScadenze(box);
  }
  var vedi = $("vedi-tutto");
  vedi.hidden = aperte.length <= SCADENZE_IN_VISTA;
  vedi.textContent = "vedi tutto";
  vedi.onclick = finestraTutteScadenze;
}

function disegnaNati() {
  var nati = stato.dati.nati
    .filter(function (n) { return -giorniDaOggi(n.data) <= 60; })
    .sort(function (a, b) { return a.data < b.data ? 1 : -1; })
    .slice(0, 5);
  var box = $("nati");
  $("cronologia-nati").hidden = !stato.dati.nati.length;
  if (!nati.length) {
    box.innerHTML = stato.dati.nati.length
      ? '<p class="vuoto">Niente di nuovo negli ultimi due mesi.</p>'
      : '<p class="vuoto">Quello che nasce compare qui.</p>';
    return;
  }
  box.innerHTML = nati.map(function (n) {
    return '<div class="riga-nato"><svg class="ic" aria-hidden="true"><use href="#frutto"/></svg>' +
      '<p><button type="button" class="link" data-id="' + esc(n.id) + '" style="color:inherit;padding:0">' + esc(n.titolo) + "</button>" +
      '<span class="didascalia" style="display:block">' + esc(testoTempoFa(n.data)) + "</span></p></div>";
  }).join("");
  box.querySelectorAll("button").forEach(function (b) {
    b.onclick = function () {
      moduloNato(stato.dati.nati.find(function (n) { return n.id === b.getAttribute("data-id"); }));
    };
  });
}

/* ---------- Finestre e moduli ---------- */

function apriFinestra(html, alSalva) {
  var f = $("finestra");
  var modulo = $("modulo");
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

function v(nome) {
  var el = $("modulo").elements[nome];
  return el ? el.value.trim() : "";
}

function opzioniAmbiti(scelto) {
  return '<option value="">nessun ambito</option>' + stato.dati.ambiti.map(function (a) {
    return '<option value="' + esc(a.id) + '"' + (a.id === scelto ? " selected" : "") + ">" + esc(a.nome) + "</option>";
  }).join("");
}

function pulsanti(conElimina, extra) {
  return '<div class="pulsanti">' +
    (conElimina ? '<button type="submit" class="link" value="elimina" formnovalidate>Elimina</button>' : "") +
    '<div class="pulsanti-destra">' + (extra || "") +
    '<button type="submit" class="pulsante" value="annulla" formnovalidate>Annulla</button>' +
    '<button type="submit" class="pulsante principale" value="salva">Salva</button></div></div>';
}

/* --- Progetto --- */

function moduloProgetto(p) {
  var nuovo = !p;
  p = p || { fase: "seme", voglia: [], ambito: stato.filtro.indexOf("ambito:") === 0 ? stato.filtro.slice(7) : "" };
  var voglia = p.voglia || [];
  var tipi = stato.dati.tipi.map(function (t) { return t.nome; });
  apriFinestra(
    "<h3>" + (nuovo ? "Nuovo progetto" : esc(p.nome)) + "</h3>" +
    '<label class="campo"><span>Nome</span><input name="nome" required value="' + esc(p.nome) + '"></label>' +
    '<label class="campo"><span>Ambito</span><select name="ambito">' + opzioniAmbiti(p.ambito) + "</select></label>" +
    '<label class="campo"><span>Tipo</span><input name="tipo" list="tipi" value="' + esc(p.tipo) + '" placeholder="podcast, album, app, scuola..."></label>' +
    '<datalist id="tipi">' + tipi.map(function (t) { return '<option value="' + esc(t) + '">'; }).join("") + "</datalist>" +
    '<label class="campo"><span>Fase</span><select name="fase">' + FASI.map(function (f) {
      return '<option value="' + f + '"' + (f === p.fase ? " selected" : "") + ">" + f + ", " + esc(etichetteDi(p)[FASI.indexOf(f)]) + "</option>";
    }).join("") + "</select></label>" +
    '<label class="campo"><span>Prossimo passo</span><input name="prossimo" value="' + esc(p.prossimoPasso) + '" placeholder="una riga"></label>' +
    '<div class="campo"><span>Che lavoro è</span><div class="spunte">' +
    '<label><input type="checkbox" name="creare"' + (voglia.indexOf("creare") > -1 ? " checked" : "") + "> creare</label>" +
    '<label><input type="checkbox" name="sistemare"' + (voglia.indexOf("sistemare") > -1 ? " checked" : "") + "> sistemare</label>" +
    "</div></div>" +
    '<label class="campo"><span>Note</span><textarea name="note">' + esc(p.note) + "</textarea></label>" +
    pulsanti(!nuovo),
    function (azione) {
      if (azione === "elimina") {
        if (!confirm("Elimino il progetto «" + p.nome + "»? Le scadenze collegate restano, senza collegamento.")) return false;
        stato.dati.progetti = stato.dati.progetti.filter(function (x) { return x.id !== p.id; });
        stato.dati.scadenze.forEach(function (s) { if (s.progetto === p.id) s.progetto = null; });
        salva(); tornaACasa(); disegna(); return true;
      }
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

/* --- Scadenza --- */

function moduloScadenza(s, predefiniti) {
  var nuova = !s;
  s = s || Object.assign({ data: "", ambito: stato.filtro.indexOf("ambito:") === 0 ? stato.filtro.slice(7) : "", spostamenti: [] }, predefiniti || {});
  var progetti = stato.dati.progetti.slice().sort(perNome);
  var storico = (s.spostamenti || []).map(function (x) {
    return "<li>dal " + esc(inData(x.da).toLocaleDateString("it-IT")) + " al " + esc(inData(x.a).toLocaleDateString("it-IT")) +
      (x.motivo ? ", " + esc(x.motivo) : "") + "</li>";
  }).join("");
  apriFinestra(
    "<h3>" + (nuova ? "Nuova scadenza" : esc(s.titolo)) + "</h3>" +
    '<label class="campo"><span>Cosa</span><input name="titolo" required value="' + esc(s.titolo) + '"></label>' +
    '<label class="campo"><span>Quando</span><input type="date" name="data" required value="' + esc(s.data) + '"></label>' +
    (nuova ? "" : '<label class="campo" id="campo-motivo" hidden><span>Perché la sposti</span><input name="motivo" placeholder="una riga, se ti va"></label>') +
    '<label class="campo"><span>Ambito</span><select name="ambito">' + opzioniAmbiti(s.ambito) + "</select></label>" +
    '<label class="campo"><span>Progetto collegato</span><select name="progetto"><option value="">nessuno</option>' +
    progetti.map(function (p) {
      return '<option value="' + esc(p.id) + '"' + (p.id === s.progetto ? " selected" : "") + ">" + esc(p.nome) + "</option>";
    }).join("") + "</select></label>" +
    '<label class="campo"><span>A chi l\'ho promesso</span><input name="promesso" value="' + esc(s.promessoA) + '" placeholder="ascoltatori, colleghi..."></label>' +
    '<div class="campo"><label class="spunte"><span style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="ricorre"' + (s.ricorre ? " checked" : "") + '> si ripete ogni settimana</span></label></div>' +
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
        // Una scadenza settimanale fatta prepara da sola la prossima
        if (s.ricorre) {
          stato.dati.scadenze.push({
            id: nuovoId(), titolo: s.titolo, data: prossimaRicorrenza(s), ambito: s.ambito,
            progetto: s.progetto, promessoA: s.promessoA, ricorre: s.ricorre, spostamenti: []
          });
        }
        salva(); disegna(); return true;
      }
      var dati = {
        titolo: v("titolo"),
        data: v("data"),
        ambito: v("ambito") || null,
        progetto: v("progetto") || null,
        promessoA: v("promesso"),
        ricorre: null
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
  // Il campo del motivo compare solo se la data cambia
  if (!nuova) {
    var campoData = $("modulo").elements.data;
    campoData.oninput = function () { $("campo-motivo").hidden = campoData.value === s.data; };
  }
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

/* --- Nato di recente (aggiunta a mano) --- */

function moduloNato(n) {
  var nuovo = !n;
  n = n || { data: oggiISO() };
  apriFinestra(
    "<h3>" + (nuovo ? "Cosa è nato" : "Nato di recente") + "</h3>" +
    '<label class="campo"><span>Cosa</span><input name="titolo" required value="' + esc(n.titolo) + '" placeholder="episodio uscito, brano chiuso..."></label>' +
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

/* --- Cassetto delle idee --- */

function finestraIdee() {
  var idee = stato.dati.idee.slice().reverse();
  apriFinestra(
    "<h3>Cassetto delle idee</h3>" +
    '<label class="campo"><span>Un\'idea, se ti va</span><textarea name="idea"></textarea></label>' +
    (idee.length ? '<ul class="elenco-finestra">' + idee.map(function (i) {
      var da = i.daProgetto ? trovaProgetto(i.daProgetto) : null;
      return '<li><span><span class="idea-testo">' + esc(i.testo) + "</span>" +
        (da ? '<span class="didascalia" style="display:block">dal frutto di «' + esc(da.nome) + "»</span>" : "") + "</span>" +
        '<button type="button" class="link" data-id="' + esc(i.id) + '">togli</button></li>';
    }).join("") + "</ul>" : "") +
    '<div class="pulsanti"><div class="pulsanti-destra">' +
    '<button type="submit" class="pulsante" value="annulla" formnovalidate>Chiudi</button>' +
    '<button type="submit" class="pulsante principale" value="salva">Metti nel cassetto</button></div></div>',
    function () {
      var t = $("modulo").elements.idea.value.trim();
      if (t) {
        stato.dati.idee.push({ id: nuovoId(), testo: t, data: oggiISO() });
        salva();
      }
      return true;
    }
  );
  $("modulo").querySelectorAll("li button").forEach(function (b) {
    b.onclick = function () {
      stato.dati.idee = stato.dati.idee.filter(function (i) { return i.id !== b.getAttribute("data-id"); });
      salva();
      finestraIdee();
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
  apriFinestra(
    "<h3>" + (nuovo ? "Nuovo ambito" : esc(a.nome)) + "</h3>" +
    '<label class="campo"><span>Nome</span><input name="nome" required value="' + esc(a.nome) + '"></label>' +
    '<label class="campo"><span>Nome breve, per i filtri</span><input name="breve" value="' + esc(a.breve) + '" placeholder="una parola"></label>' +
    '<label class="campo"><span>Colore</span><select name="colore">' + COLORI.map(function (c) {
      return '<option value="' + c[0] + '"' + (c[0] === a.colore ? " selected" : "") + ">" + c[1] + "</option>";
    }).join("") + "</select></label>" +
    '<div class="campo"><span>Icona</span><div class="scelta-icone">' +
    ICONE_AMBITO.map(function (ic) {
      return '<label title="' + esc(ic[1]) + '"><input type="radio" name="icona" value="' + ic[0] + '"' + (a.icona === ic[0] ? " checked" : "") + '>' +
        '<svg class="icona-ambito" aria-hidden="true"><use href="#ambito-' + ic[0] + '"/></svg>' + esc(ic[1]) + "</label>";
    }).join("") +
    '<label><input type="radio" name="icona" value=""' + (!a.icona ? " checked" : "") + '><svg class="icona-ambito" aria-hidden="true"></svg>nessuna</label>' +
    "</div></div>" +
    pulsanti(!nuovo),
    function (azione) {
      if (azione === "elimina") { chiediEliminaAmbito(a); return false; }
      if (!v("nome")) return false;
      var scelta = $("modulo").querySelector('input[name="icona"]:checked');
      var dati = { nome: v("nome"), breve: v("breve"), colore: v("colore"), icona: scelta ? scelta.value : "" };
      if (nuovo) stato.dati.ambiti.push(Object.assign({ id: nuovoId() }, dati));
      else Object.assign(a, dati);
      salva(); disegna();
      finestraAmbiti();
      return false; // resta aperta sull'elenco degli ambiti
    }
  );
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
        scadenze.forEach(function (s) { s.ambito = nuovo; });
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

  $("vista-progetto").innerHTML =
    '<p class="ritorno"><button type="button" class="link" id="torna">&larr; Torna a Pando</button></p>' +
    '<header class="scheda-testa"' + (a ? ' style="--colore-ambito:' + esc(a.colore) + '"' : "") + ">" +
    '<svg class="ic grande" aria-hidden="true"><use href="#' + esc(p.fase) + '"/></svg>' +
    '<div><h2 class="scheda-titolo">' + esc(p.nome) + "</h2>" +
    '<p class="didascalia">' + esc(pezzi.join(", ")) + "</p></div>" +
    iconaAmbito(a) +
    '<button type="button" class="link" id="modifica-progetto">Modifica</button>' +
    "</header>" +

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
    (p.fase === "frutto" ? '<p><button type="button" class="link" id="lascia-seme"><svg class="ic piccola"><use href="#seme"/></svg>Lascia cadere un seme nel cassetto</button></p>' : "") +
    "</section>" +

    '<div class="scheda-colonne">' +
    "<div>" +
    '<section class="scheda-sezione"><div class="intestazione"><h3>Prossimo passo</h3></div>' +
    '<input class="campo-libero" id="campo-prossimo" value="' + esc(p.prossimoPasso) + '" placeholder="una riga, quando ti va"></section>' +
    '<section class="scheda-sezione"><div class="intestazione"><h3>Note</h3></div>' +
    '<textarea class="campo-libero" id="campo-note" rows="8" placeholder="appunti liberi">' + esc(p.note) + "</textarea></section>" +
    "</div>" +
    "<div>" +
    '<section class="scheda-sezione"><div class="intestazione"><h3>Dove sono i file</h3><button type="button" class="link" id="nuovo-puntatore">+ aggiungi</button></div>' +
    (puntatori.length ? '<ul class="puntatori">' + puntatori.map(rigaPuntatore).join("") + "</ul>"
      : '<p class="vuoto">Nessun puntatore. Puoi aggiungere una cartella del Mac o un link a un file nel cloud.</p>') +
    "</section>" +
    '<section class="scheda-sezione"><div class="intestazione"><h3>Scadenze</h3><button type="button" class="link" id="nuova-scadenza-progetto">+ scadenza</button></div>' +
    (scadenze.length ? '<div class="elenco-scadenze" id="scadenze-progetto">' + scadenze.map(rigaScadenza).join("") + "</div>"
      : '<p class="vuoto">Nessuna scadenza collegata.</p>') +
    "</section>" +
    "</div></div>";

  $("torna").onclick = tornaACasa;
  $("modifica-progetto").onclick = function () { moduloProgetto(p); };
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
  $("campo-note").onchange = function () {
    p.note = this.value; toccatoOra(p); salva(); disegna();
  };

  $("nuovo-puntatore").onclick = function () { moduloPuntatore(p, null); };
  document.querySelectorAll("#vista-progetto .puntatori [data-azione]").forEach(function (b) {
    var punt = puntatori.find(function (x) { return x.id === b.getAttribute("data-id"); });
    b.onclick = function () {
      var azione = b.getAttribute("data-azione");
      if (azione === "finder") mostraNelFinder(punt);
      if (azione === "modifica") moduloPuntatore(p, punt);
    };
  });
  controllaPuntatori(puntatori);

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

function rigaPuntatore(x) {
  var nome = x.nome || nomeDalPercorso(x.indirizzo);
  var azioni;
  if (x.tipo === "link" && /^https?:\/\//i.test(x.indirizzo)) {
    azioni = '<a class="link" href="' + esc(x.indirizzo) + '" target="_blank" rel="noopener noreferrer">apri</a>';
  } else if (x.tipo === "link") {
    azioni = ""; // un link che non inizia con http non si apre
  } else {
    azioni = '<button type="button" class="link" data-azione="finder" data-id="' + esc(x.id) + '">mostra nel Finder</button>';
  }
  return '<li data-puntatore="' + esc(x.id) + '">' +
    '<div><span class="puntatore-nome">' + esc(nome) + "</span>" +
    '<span class="didascalia puntatore-dove">' + (x.tipo === "link" ? "link, " : "sul Mac, ") + esc(x.indirizzo) + "</span>" +
    '<span class="didascalia puntatore-stato"></span></div>' +
    '<div class="puntatore-azioni">' + azioni +
    '<button type="button" class="link" data-azione="modifica" data-id="' + esc(x.id) + '">modifica</button></div></li>';
}

/* Per i percorsi del Mac chiede al programma se esistono (solo la data, mai il contenuto) */
function controllaPuntatori(puntatori) {
  puntatori.filter(function (x) { return x.tipo === "mac"; }).forEach(function (x) {
    fetch("/api/percorso?p=" + encodeURIComponent(x.indirizzo))
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var riga = document.querySelector('[data-puntatore="' + CSS.escape(String(x.id)) + '"]');
        if (!riga) return;
        if (!j.esiste) {
          riga.querySelector(".puntatore-stato").textContent = "non è su questo Mac (forse sull'altro PC)";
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
  var nuovo = !x;
  x = x || {};
  apriFinestra(
    "<h3>" + (nuovo ? "Dove sono i file" : "Modifica il puntatore") + "</h3>" +
    '<label class="campo"><span>Percorso sul Mac o link</span><input name="indirizzo" required value="' + esc(x.indirizzo) + '" placeholder="/Users/... oppure https://..."></label>' +
    '<p class="aiuto">Per copiare il percorso dal Finder: tasto destro sulla cartella, tieni premuto il tasto Opzione e scegli «Copia come nome percorso». Per un file nel cloud (kDrive, iCloud, Google Drive...) basta incollare il link.</p>' +
    '<label class="campo"><span>Nome da mostrare</span><input name="nome" value="' + esc(x.nome) + '" placeholder="facoltativo"></label>' +
    '<p class="aiuto" id="errore-indirizzo" hidden>Non lo riconosco: deve iniziare con / (un percorso del Mac) o con https:// (un link).</p>' +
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
  if (b) b.textContent = "Togli il puntatore";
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
    '<p class="aiuto">Finisce nel cassetto delle idee, con un ricordo del progetto da cui è nata.</p>' +
    pulsanti(false),
    function () {
      var t = $("modulo").elements.idea.value.trim();
      if (!t) return false;
      stato.dati.idee.push({ id: nuovoId(), testo: t, data: oggiISO(), daProgetto: p.id });
      salva(); return true;
    }
  );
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
  fetch("/api/stato", { cache: "no-store" })
    .then(function (r) { return r.json(); })
    .then(function (j) { if (j.rev != null && j.rev !== stato.dati.rev) carica(); })
    .catch(function () {});
}

/* --- Impostazioni --- */

function finestraImpostazioni() {
  var imp = Object.assign({ promemoria: true, paginaOgniGiorno: true }, stato.dati.impostazioni || {});
  apriFinestra(
    "<h3>Impostazioni</h3>" +
    '<div class="campo"><label class="spunte"><span style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="promemoria"' + (imp.promemoria ? " checked" : "") + "> promemoria delle scadenze</span></label></div>" +
    '<p class="aiuto">Al massimo due cenni per scadenza, di giorno, in una finestrella che sparisce da sola.</p>' +
    '<div class="campo"><label class="spunte"><span style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="pagina"' + (imp.paginaOgniGiorno ? " checked" : "") + "> apri questa pagina la prima volta di ogni giorno</span></label></div>" +
    '<h3 style="font-size:17px;margin-top:18px">Avvio automatico</h3>' +
    '<p class="aiuto" id="stato-avvio" style="margin-top:4px">Controllo...</p>' +
    '<p><button type="button" class="link" id="spegni">Spegni Pando adesso</button></p>' +
    pulsanti(false),
    function () {
      stato.dati.impostazioni = {
        promemoria: $("modulo").elements.promemoria.checked,
        paginaOgniGiorno: $("modulo").elements.pagina.checked
      };
      salva(); return true;
    }
  );
  fetch("/api/stato", { cache: "no-store" })
    .then(function (r) { return r.json(); })
    .then(function (j) {
      $("stato-avvio").textContent = j.avvioAutomatico
        ? "Attivo: Pando si accende da solo con il Mac. Per toglierlo, doppio clic su «Disattiva avvio automatico» nella cartella di Pando."
        : "Non attivo. Per attivarlo, doppio clic su «Attiva avvio automatico» nella cartella di Pando.";
    })
    .catch(function () {});
  $("spegni").onclick = function () {
    if (!confirm("Spengo Pando? I promemoria si fermano finché non lo riaccendi o riaccendi il Mac.")) return;
    fetch("/api/spegni", { method: "POST" }).then(function () {
      chiudiFinestra();
      mostraAvviso("Pando è spento. Per riaccenderlo: doppio clic su «Avvia Pando».");
    });
  };
}

/* ---------- Avvio ---------- */

$("nuovo-progetto").onclick = function () { moduloProgetto(null); };
$("nuova-scadenza").onclick = function () { moduloScadenza(null); };
$("nuovo-nato").onclick = function () { moduloNato(null); };
$("cronologia-nati").onclick = finestraCronologia;
$("apri-cassetto").onclick = finestraIdee;
$("apri-ambiti").onclick = finestraAmbiti;
$("apri-impostazioni").onclick = finestraImpostazioni;
window.addEventListener("hashchange", function () { disegna(); window.scrollTo(0, 0); });

// Se la pagina resta aperta, a mezzanotte i conti dei giorni si aggiornano
setInterval(disegna, 10 * 60 * 1000);
document.addEventListener("visibilitychange", function () { if (!document.hidden) disegna(); });

disegnaTavolaPando($("tavola"), { larghezza: 1280, altezza: 250, carattere: "Didot, serif", dimensioneDidascalia: 17 });

// Se un promemoria sposta una scadenza, la pagina aperta si aggiorna da sola
setInterval(controllaRevisione, 20000);
setInterval(caricaAttivita, 20000);

carica();
