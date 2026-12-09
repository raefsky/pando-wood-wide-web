/* Pando, la tavola del bosco.
   Disegna in SVG la colonia di pioppi tremuli con la radice comune,
   in stile tavola naturalistica (tratto a inchiostro, tratteggio, punteggiato).
   I numeri "a caso" sono fissi: lo stesso progetto dà sempre lo stesso albero. */
"use strict";

/* ---------- Il bosco vivo ----------
   Un albero per ogni progetto, tutti sulla stessa radice.
   L'albero cresce con la fase: seme sotto terra, germoglio, fusto, fiore (con gli
   amenti), frutto (con la lanugine dei semi). Ogni albero ha la sua forma, che nasce
   dal progetto stesso e non cambia da un giorno all'altro. I progetti arrivati a
   frutto restano nel bosco, più chiari. Nessun albero appassisce. */

// Un numero fisso ricavato dal testo: lo stesso progetto dà sempre lo stesso albero
function semeDaTesto(testo) {
  var h = 2166136261;
  for (var i = 0; i < testo.length; i++) { h ^= testo.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 2147483646) + 1;
}

function generatoreFisso(seme) {
  var s = seme;
  var g = {
    caso: function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; },
    tra: function (a, b) { return a + (b - a) * g.caso(); }
  };
  return g;
}

/* alberi: [{ id, nome, fase, colore, testo }] in ordine di nascita */
function disegnaBoscoVivo(svg, alberi, opzioni) {
  opzioni = opzioni || {};
  var NS = "http://www.w3.org/2000/svg";
  var L = opzioni.larghezza || 1280;
  var A = opzioni.altezza || 250;
  var SUOLO = Math.round(A * 0.62);
  var RIZOMA = SUOLO + (A - SUOLO) * 0.42;
  var ALTO = SUOLO - 12;
  var g0 = generatoreFisso(7);

  svg.setAttribute("viewBox", "0 0 " + L + " " + A);
  svg.innerHTML = "";

  function el(nome, attr, padre) {
    var e = document.createElementNS(NS, nome);
    for (var k in attr) e.setAttribute(k, attr[k]);
    (padre || svg).appendChild(e);
    return e;
  }
  function linea(d, spessore, padre) {
    return el("path", { d: d, fill: "none", stroke: "currentColor", "stroke-width": spessore, "stroke-linecap": "round", "stroke-linejoin": "round" }, padre);
  }
  function n1(x) { return x.toFixed(1); }

  var gSuolo = el("g", { opacity: "0.9" });
  var gRadici = el("g", {});
  var gAlberi = el("g", {});

  // Il suolo, come nella tavola di sempre
  var d = "M 0 " + SUOLO;
  for (var x = 0; x <= L; x += 24) d += " L " + x + " " + n1(SUOLO + g0.tra(-1.2, 1.2));
  linea(d, 1.1, gSuolo);
  for (var i = 0; i < 900; i++) {
    var px = g0.tra(0, L), py = SUOLO + 4 + Math.pow(g0.caso(), 1.8) * (A - SUOLO - 30);
    el("circle", { cx: n1(px), cy: n1(py), r: g0.tra(0.35, 0.8).toFixed(2), fill: "currentColor", opacity: "0.55" }, gSuolo);
  }
  for (var gg = 0; gg < 70; gg++) {
    var gx = g0.tra(10, L - 10);
    for (var f = 0; f < 3; f++) {
      var h = g0.tra(3, 8), inc = g0.tra(-3, 3);
      linea("M " + n1(gx) + " " + SUOLO + " q " + n1(inc / 2) + " " + n1(-h / 2) + " " + n1(inc) + " " + n1(-h), 0.6, gSuolo);
      gx += g0.tra(1, 2.5);
    }
  }

  var n = alberi.length;
  var passo = n ? (L * 0.86) / n : L;
  var scala = n > 10 ? Math.max(0.55, 10 / n) : 1;
  var punti = [];

  // Una foglia di pioppo tremulo: tonda con la punta, su un lungo picciolo
  function foglia(r, fx, fy, dim, padre) {
    var gf = el("g", { transform: "translate(" + n1(fx) + " " + n1(fy) + ") rotate(" + r.tra(0, 360).toFixed(0) + ")" }, padre);
    linea("M 0 0 L 0 " + n1(dim * 0.9), 0.45, gf);
    var piena = r.caso() < 0.35;
    el("path", {
      d: "M 0 " + n1(-dim * 0.1) + " C " + n1(-dim) + " " + n1(-dim * 0.1) + ", " + n1(-dim) + " " + n1(-dim * 1.6) +
        ", 0 " + n1(-dim * 2) + " C " + n1(dim) + " " + n1(-dim * 1.6) + ", " + n1(dim) + " " + n1(-dim * 0.1) + ", 0 " + n1(-dim * 0.1) + " z",
      fill: piena ? "currentColor" : "none", stroke: "currentColor", "stroke-width": 0.6, "fill-opacity": piena ? 0.85 : 0
    }, gf);
    if (!piena) linea("M 0 " + n1(-dim * 0.2) + " L 0 " + n1(-dim * 1.7), 0.35, gf);
  }

  // Un pioppo: fusto, corteccia, rami, foglie. «come» dice quanto è grande e cosa porta
  function pioppo(r, bx, alto, come, padre) {
    var top = SUOLO - alto;
    var base = r.tra(4.5, 6.5) * come.spessore, cima = 1.2;
    var curva = r.tra(-6, 6) * come.spessore;
    var sx = "M " + n1(bx - base) + " " + SUOLO + " C " + n1(bx - base * 0.8 + curva) + " " + n1(SUOLO - alto * 0.4) + ", " +
      n1(bx - cima + curva) + " " + n1(top + alto * 0.3) + ", " + n1(bx - cima + curva * 0.6) + " " + n1(top);
    var dx = "M " + n1(bx + base) + " " + SUOLO + " C " + n1(bx + base * 0.8 + curva) + " " + n1(SUOLO - alto * 0.4) + ", " +
      n1(bx + cima + curva) + " " + n1(top + alto * 0.3) + ", " + n1(bx + cima + curva * 0.6) + " " + n1(top);
    linea(sx, 1, padre);
    linea(dx, 1, padre);
    for (var o = 0; o < Math.round(alto / 14); o++) {
      var t = r.tra(0.05, 0.8), oy = SUOLO - alto * t;
      var larg = base * (1 - t) + cima * t;
      var ox = bx + curva * t * 0.9 + r.tra(-larg * 0.4, larg * 0.4);
      if (r.caso() < 0.45) el("path", { d: "M " + n1(ox - 2.2) + " " + n1(oy) + " q 2.2 -1.6 4.4 0 q -2.2 1.2 -4.4 0 z", fill: "currentColor" }, padre);
      else linea("M " + n1(ox - larg * 0.5) + " " + n1(oy) + " l " + n1(larg * 0.7) + " " + r.tra(-0.6, 0.6).toFixed(1), 0.6, padre);
    }
    for (var s = 0; s < alto * 0.7; s += 4) {
      var tt = s / alto, yy = SUOLO - s - 4, ll = base * (1 - tt) + cima * tt;
      linea("M " + n1(bx + curva * tt + ll * 0.35) + " " + n1(yy) + " l " + n1(ll * 0.5) + " -1.2", 0.45, padre);
    }
    var rami = [];
    for (var k = 0; k < come.rami; k++) {
      var rt = r.tra(0.42, 0.97), ry = SUOLO - alto * rt, rx = bx + curva * rt * 0.8;
      var verso = k % 2 === 0 ? -1 : 1;
      var lung = r.tra(16, 34) * (1.25 - rt * 0.6) * come.chioma;
      var ex = rx + verso * lung, ey = ry - lung * r.tra(0.6, 1.1);
      linea("M " + n1(rx) + " " + n1(ry) + " Q " + n1(rx + verso * lung * 0.3) + " " + n1(ry - lung * 0.6) + " " + n1(ex) + " " + n1(ey), 0.7, padre);
      rami.push([ex, ey]);
      rami.push([(rx + ex) / 2, (ry + ey) / 2 - 3]);
    }
    rami.push([bx + curva * 0.6, top]);
    rami.forEach(function (pt) {
      var nf = Math.round((come.foglie[0] + r.caso() * (come.foglie[1] - come.foglie[0])) * scala);
      for (var q = 0; q < nf; q++) {
        var ang = r.tra(0, Math.PI * 2), dist = r.tra(1, 13) * come.chioma;
        foglia(r, pt[0] + Math.cos(ang) * dist, pt[1] + Math.sin(ang) * dist * 0.8, r.tra(2.8, 4.6), padre);
      }
    });
    // Gli amenti: i fiori del pioppo, a grappolo, che pendono dai rami
    if (come.amenti) {
      rami.filter(function (_, i) { return i % 2 === 0; }).slice(0, 7).forEach(function (pt) {
        var ax = pt[0] + r.tra(-6, 6), ay = pt[1] + r.tra(9, 13), lu = r.tra(11, 15), pend = r.tra(-2.5, 2.5);
        linea("M " + n1(ax) + " " + n1(ay - 4) + " L " + n1(ax) + " " + n1(ay), 0.5, padre);
        linea("M " + n1(ax) + " " + n1(ay) + " q " + n1(pend) + " " + n1(lu / 2) + " " + n1(pend * 1.6) + " " + n1(lu), 3.4, padre).setAttribute("stroke-opacity", "0.35");
        linea("M " + n1(ax) + " " + n1(ay) + " q " + n1(pend) + " " + n1(lu / 2) + " " + n1(pend * 1.6) + " " + n1(lu), 0.6, padre);
        for (var m = 0; m < 7; m++) {
          var my = ay + lu * (m + 0.5) / 7, mx = ax + pend * 1.6 * (m + 0.5) / 7;
          el("circle", { cx: n1(mx + (m % 2 ? 0.9 : -0.9)), cy: n1(my), r: "0.75", fill: "currentColor" }, padre);
        }
      });
    }
    // La lanugine: i semi col pappo bianco che il vento porta via
    if (come.lanugine) {
      for (var w = 0; w < 9; w++) {
        var lx = bx + r.tra(14, 60), ly = top + r.tra(-10, alto * 0.4);
        el("circle", { cx: n1(lx), cy: n1(ly), r: "1", fill: "currentColor" }, padre);
        for (var p = 0; p < 8; p++) {
          var a = p * Math.PI / 4 + r.tra(-0.25, 0.25), lp = r.tra(3.8, 5.2);
          linea("M " + n1(lx) + " " + n1(ly) + " q " + n1(Math.cos(a) * lp * 0.5) + " " + n1(Math.sin(a) * lp * 0.5 - 0.6) + " " + n1(Math.cos(a) * lp) + " " + n1(Math.sin(a) * lp), 0.4, padre);
        }
      }
    }
    return top;
  }

  // Seme: sotto terra, già attaccato alla radice comune
  function semeSottoTerra(r, bx, padre) {
    var sy = SUOLO + (RIZOMA - SUOLO) * 0.45, rot = r.tra(-30, 30);
    // Il cumulo di terra appena smossa: dice che lì c'è un seme
    el("path", { d: "M " + n1(bx - 16) + " " + SUOLO + " Q " + n1(bx) + " " + (SUOLO - 11) + " " + n1(bx + 16) + " " + SUOLO + " z", fill: "currentColor", "fill-opacity": "0.12", stroke: "currentColor", "stroke-width": 1 }, padre);
    for (var z = 0; z < 5; z++) el("circle", { cx: n1(bx + r.tra(-10, 10)), cy: n1(SUOLO - r.tra(1.5, 5)), r: "0.7", fill: "currentColor" }, padre);
    el("ellipse", { cx: n1(bx), cy: n1(sy), rx: "7", ry: "4.4", transform: "rotate(" + rot.toFixed(0) + " " + n1(bx) + " " + n1(sy) + ")", fill: "none", stroke: "currentColor", "stroke-width": 0.9 }, padre);
    linea("M " + n1(bx - 3) + " " + n1(sy - 0.6) + " q 3 -1.6 6 0 M " + n1(bx - 2.4) + " " + n1(sy + 1) + " q 2.4 -1 4.8 0", 0.45, padre);
    linea("M " + n1(bx + 1) + " " + n1(sy - 3.4) + " q 1 -3.4 -0.6 -6.4", 0.7, padre);
    return SUOLO - 10;
  }

  // Germoglio: un pollone appena uscito dal suolo
  function germoglio(r, bx, padre) {
    var hp = r.tra(20, 28);
    linea("M " + n1(bx) + " " + SUOLO + " Q " + n1(bx + r.tra(-3, 3)) + " " + n1(SUOLO - hp / 2) + " " + n1(bx + r.tra(-2, 2)) + " " + n1(SUOLO - hp), 1, padre);
    for (var pf = 0; pf < 5; pf++) {
      var py2 = SUOLO - hp + pf * hp * 0.16, ver = pf % 2 ? 1 : -1;
      var gp = el("g", { transform: "translate(" + n1(bx + ver * 3) + " " + n1(py2) + ") rotate(" + (ver * r.tra(30, 70)).toFixed(0) + ")" }, padre);
      el("path", { d: "M 0 0 C -3 0, -3 -4.5, 0 -5.5 C 3 -4.5, 3 0, 0 0 z", fill: "none", stroke: "currentColor", "stroke-width": 0.6 }, gp);
    }
    return SUOLO - hp;
  }

  alberi.forEach(function (a, i) {
    var r = generatoreFisso(semeDaTesto(a.id));
    var bx = n === 1 ? L / 2 : L * 0.07 + passo * (i + 0.5) + r.tra(-1, 1) * Math.min(8, passo * 0.12);
    var aFrutto = a.fase === "frutto";
    var inverno = a.stato === "riposo"; // a riposo: come d'inverno, quasi senza foglie
    var g = el("g", { "class": "albero" + (aFrutto ? " a-frutto" : "") + (a.stato ? " " + a.stato : ""), "data-id": a.id, tabindex: "0", role: "link",
      "aria-label": a.nome + (a.testo ? ", " + a.testo : ""), style: "--colore-albero:" + (a.colore || "currentColor") }, gAlberi);
    el("title", {}, g).textContent = a.nome + (a.testo ? " · " + a.testo : "");
    var zona = el("rect", { fill: "transparent", stroke: "none" }, g);
    var top;
    if (a.fase === "seme") top = semeSottoTerra(r, bx, g);
    else if (a.fase === "germoglio") top = germoglio(r, bx, g);
    else if (a.fase === "fusto") top = pioppo(r, bx, r.tra(0.36, 0.46) * ALTO, { spessore: 0.7 * scala + 0.3, chioma: 0.75 * scala + 0.25, rami: 4, foglie: inverno ? [0, 1] : [6, 10] }, g);
    else if (a.fase === "fiore") top = pioppo(r, bx, r.tra(0.68, 0.8) * ALTO, { spessore: scala, chioma: scala, rami: 7 + Math.floor(r.caso() * 3), foglie: inverno ? [0, 1] : [8, 13], amenti: !inverno }, g);
    else top = pioppo(r, bx, r.tra(0.82, 0.95) * ALTO, { spessore: scala, chioma: scala, rami: 8 + Math.floor(r.caso() * 3), foglie: [9, 15], lanugine: true }, g);
    // Cresce: una fogliolina nuova, chiara, in cima
    if (a.stato === "cresce") {
      var gn = el("g", { "class": "nuova", transform: "translate(" + n1(bx + 1) + " " + n1(top - (a.fase === "seme" || a.fase === "germoglio" ? 1 : 10)) + ") rotate(" + r.tra(-20, 20).toFixed(0) + ")" }, g);
      linea("M 0 6 L 0 0", 0.6, gn);
      el("path", { "class": "foglia-nuova", d: "M 0 0 C -6.5 -1.5, -6.5 -10, 0 -14 C 6.5 -10, 6.5 -1.5, 0 0 z", fill: "#b5d68f", stroke: "currentColor", "stroke-width": 0.7 }, gn);
      linea("M 0 -1.5 L 0 -12", 0.45, gn);
    }
    // Appena finito: per un giorno, i semi del pioppo volano via col vento
    if (a.stato === "festa") {
      var gv = el("g", { "class": "volo" }, g);
      for (var v = 0; v < 7; v++) {
        var gs = el("g", { "class": "seme-in-volo", style: "animation-delay:" + (v * 0.9).toFixed(1) + "s", transform: "translate(" + n1(bx + r.tra(-30, 30)) + " " + n1(top + r.tra(0, 40)) + ")" }, gv);
        el("circle", { cx: 0, cy: 0, r: "1.1", fill: "currentColor" }, gs);
        for (var pp = 0; pp < 8; pp++) {
          var an = pp * Math.PI / 4;
          linea("M 0 0 l " + n1(Math.cos(an) * 4.6) + " " + n1(Math.sin(an) * 4.6 - 0.8), 0.4, gs);
        }
      }
    }
    // La sua radice scende fino a quella comune
    var dalSuolo = a.fase === "seme" ? SUOLO + (RIZOMA - SUOLO) * 0.45 + 2 : SUOLO;
    linea("M " + n1(bx) + " " + n1(dalSuolo) + " C " + n1(bx + r.tra(-6, 6)) + " " + n1(dalSuolo + 10) + ", " +
      n1(bx + r.tra(-8, 8)) + " " + n1(RIZOMA - 8) + ", " + n1(bx + r.tra(-3, 3)) + " " + n1(RIZOMA), a.fase === "seme" ? 0.8 : 1.6, g);
    // La zona sensibile al clic: tutta la striscia dell'albero, dalla cima alla radice
    var largo = Math.min(passo * 0.9, 90);
    zona.setAttribute("x", n1(bx - largo / 2));
    zona.setAttribute("y", n1(Math.max(0, top - 16)));
    zona.setAttribute("width", n1(largo));
    zona.setAttribute("height", n1(RIZOMA + 4 - Math.max(0, top - 16)));
    punti.push({ x: bx });
  });

  // Il rizoma: una sola radice che unisce tutti i fusti
  if (!punti.length) {
    // Ancora nessun progetto: la radice c'è già, con qualche seme che aspetta
    [0.18, 0.37, 0.58, 0.81].forEach(function (p) { punti.push({ x: p * L }); });
    punti.forEach(function (pt) {
      var sy = SUOLO + (RIZOMA - SUOLO) * 0.5;
      el("ellipse", { cx: n1(pt.x), cy: n1(sy), rx: "3.6", ry: "2.2", fill: "none", stroke: "currentColor", "stroke-width": 0.8, opacity: "0.8" }, gRadici);
      linea("M " + n1(pt.x) + " " + n1(sy + 2.2) + " Q " + n1(pt.x + g0.tra(-3, 3)) + " " + n1((sy + RIZOMA) / 2) + " " + n1(pt.x) + " " + n1(RIZOMA), 0.7, gRadici);
    });
  }
  var inizio = Math.min(punti[0].x - 40, L * 0.04), fine = Math.max(punti[punti.length - 1].x + 44, L * 0.96);
  var rz = "M " + n1(inizio) + " " + n1(RIZOMA + 4);
  var prec = inizio;
  punti.forEach(function (pt) {
    rz += " Q " + n1((prec + pt.x) / 2) + " " + n1(RIZOMA + g0.tra(-6, 8)) + " " + n1(pt.x) + " " + n1(RIZOMA + g0.tra(-2, 2));
    prec = pt.x;
  });
  rz += " Q " + n1((prec + fine) / 2) + " " + n1(RIZOMA + 6) + " " + n1(fine) + " " + n1(RIZOMA + 2);
  linea(rz, 2.4, gRadici);
  for (var tx = inizio + 10; tx < fine - 4; tx += 5) linea("M " + n1(tx) + " " + n1(RIZOMA - 1) + " l 2 3", 0.4, gRadici);

  function radichetta(x0, y0, lung, ang, spess, livello) {
    var x1 = x0 + Math.cos(ang) * lung, y1 = y0 + Math.sin(ang) * lung;
    linea("M " + n1(x0) + " " + n1(y0) + " Q " + n1((x0 + x1) / 2 + g0.tra(-4, 4)) + " " + n1((y0 + y1) / 2) + " " + n1(x1) + " " + n1(y1), spess, gRadici);
    if (livello < 3 && y1 < A - 22) {
      var figli = 1 + Math.floor(g0.caso() * 2);
      for (var c = 0; c < figli; c++) radichetta(x1, y1, lung * g0.tra(0.45, 0.7), ang + g0.tra(-0.7, 0.7), spess * 0.65, livello + 1);
    }
  }
  for (var q = 0; q < 34; q++) radichetta(g0.tra(inizio + 10, fine - 10), RIZOMA + 2, g0.tra(12, 26), Math.PI / 2 + g0.tra(-0.6, 0.6), 0.8, 0);

  if (opzioni.senzaDidascalia) return;
  var testo = el("text", { x: L / 2, y: A - 6, "text-anchor": "middle", fill: "currentColor", "font-style": "italic", "font-size": opzioni.dimensioneDidascalia || 16, "font-family": opzioni.carattere || "serif" });
  testo.textContent = didascaliaBosco(n);
}

function didascaliaBosco(n) {
  return n ? "Ogni albero è un tuo progetto: fusti diversi, una sola radice." : "La radice c'è già. Il bosco cresce con i tuoi progetti.";
}
