/* Pando, la tavola del bosco.
   Disegna in SVG la colonia di pioppi tremuli con la radice comune,
   in stile tavola naturalistica (tratto a inchiostro, tratteggio, punteggiato).
   Il disegno è generato ma sempre uguale: usa un generatore di numeri "fisso". */
"use strict";

function disegnaTavolaPando(svg, opzioni) {
  opzioni = opzioni || {};
  var NS = "http://www.w3.org/2000/svg";
  var L = opzioni.larghezza || 960;
  var A = opzioni.altezza || 300;
  var SUOLO = Math.round(A * 0.62);
  var seme = opzioni.seme || 7;

  // Numeri pseudo-casuali ripetibili
  function caso() {
    seme = (seme * 16807) % 2147483647;
    return (seme - 1) / 2147483646;
  }
  function tra(a, b) { return a + (b - a) * caso(); }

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

  var gSuolo = el("g", { opacity: "0.9" });
  var gRadici = el("g", {});
  var gTronchi = el("g", {});
  var gFoglie = el("g", {});

  // Il suolo: una linea leggermente mossa e un punteggiato che si dirada verso il basso
  var d = "M 0 " + SUOLO;
  for (var x = 0; x <= L; x += 24) d += " L " + x + " " + (SUOLO + tra(-1.2, 1.2)).toFixed(1);
  linea(d, 1.1, gSuolo);
  for (var i = 0; i < 900; i++) {
    var px = tra(0, L), py = SUOLO + 4 + Math.pow(caso(), 1.8) * (A - SUOLO - 30);
    el("circle", { cx: px.toFixed(1), cy: py.toFixed(1), r: tra(0.35, 0.8).toFixed(2), fill: "currentColor", opacity: "0.55" }, gSuolo);
  }
  // Ciuffi d'erba sulla linea del suolo
  for (var g = 0; g < 70; g++) {
    var gx = tra(10, L - 10);
    for (var f = 0; f < 3; f++) {
      var h = tra(3, 8), inc = tra(-3, 3);
      linea("M " + gx.toFixed(1) + " " + SUOLO + " q " + (inc / 2).toFixed(1) + " " + (-h / 2).toFixed(1) + " " + inc.toFixed(1) + " " + (-h).toFixed(1), 0.6, gSuolo);
      gx += tra(1, 2.5);
    }
  }

  // I fusti: tutti diversi, tutti dalla stessa radice
  var posizioni = opzioni.fusti || [0.08, 0.17, 0.25, 0.36, 0.45, 0.55, 0.63, 0.74, 0.83, 0.92];
  var RIZOMA = SUOLO + (A - SUOLO) * 0.42;
  var punti = [];

  posizioni.forEach(function (p, n) {
    var bx = p * L + tra(-8, 8);
    var alto = (opzioni.altezze ? opzioni.altezze[n] : tra(0.62, 0.95)) * (SUOLO - 12);
    var top = SUOLO - alto;
    var base = tra(4.5, 6.5), cima = 1.2;
    var curva = tra(-6, 6);
    punti.push({ x: bx, top: top });

    // Contorno del fusto: due linee che si assottigliano
    var sx = "M " + (bx - base).toFixed(1) + " " + SUOLO + " C " + (bx - base * 0.8 + curva).toFixed(1) + " " + (SUOLO - alto * 0.4).toFixed(1) + ", " +
      (bx - cima + curva).toFixed(1) + " " + (top + alto * 0.3).toFixed(1) + ", " + (bx - cima + curva * 0.6).toFixed(1) + " " + top.toFixed(1);
    var dx = "M " + (bx + base).toFixed(1) + " " + SUOLO + " C " + (bx + base * 0.8 + curva).toFixed(1) + " " + (SUOLO - alto * 0.4).toFixed(1) + ", " +
      (bx + cima + curva).toFixed(1) + " " + (top + alto * 0.3).toFixed(1) + ", " + (bx + cima + curva * 0.6).toFixed(1) + " " + top.toFixed(1);
    linea(sx, 1, gTronchi);
    linea(dx, 1, gTronchi);

    // La corteccia del pioppo tremulo: "occhi" scuri e brevi segni orizzontali
    for (var o = 0; o < Math.round(alto / 14); o++) {
      var t = tra(0.05, 0.8);
      var oy = SUOLO - alto * t;
      var larg = base * (1 - t) + cima * t;
      var ox = bx + curva * t * 0.9 + tra(-larg * 0.4, larg * 0.4);
      if (caso() < 0.45) {
        el("path", { d: "M " + (ox - 2.2).toFixed(1) + " " + oy.toFixed(1) + " q 2.2 -1.6 4.4 0 q -2.2 1.2 -4.4 0 z", fill: "currentColor" }, gTronchi);
      } else {
        linea("M " + (ox - larg * 0.5).toFixed(1) + " " + oy.toFixed(1) + " l " + (larg * 0.7).toFixed(1) + " " + tra(-0.6, 0.6).toFixed(1), 0.6, gTronchi);
      }
    }
    // Tratteggio d'ombra sul lato destro
    for (var s = 0; s < alto * 0.7; s += 4) {
      var tt = s / alto, yy = SUOLO - s - 4;
      var ll = base * (1 - tt) + cima * tt;
      linea("M " + (bx + curva * tt + ll * 0.35).toFixed(1) + " " + yy.toFixed(1) + " l " + (ll * 0.5).toFixed(1) + " -1.2", 0.45, gTronchi);
    }

    // Rami: pochi, sottili, verso l'alto
    var rami = [];
    var nr = 7 + Math.floor(caso() * 4);
    for (var r = 0; r < nr; r++) {
      var rt = tra(0.42, 0.97);
      var ry = SUOLO - alto * rt;
      var rx = bx + curva * rt * 0.8;
      var verso = r % 2 === 0 ? -1 : 1;
      var lung = tra(16, 34) * (1.25 - rt * 0.6);
      var ex = rx + verso * lung, ey = ry - lung * tra(0.6, 1.1);
      linea("M " + rx.toFixed(1) + " " + ry.toFixed(1) + " Q " + (rx + verso * lung * 0.3).toFixed(1) + " " + (ry - lung * 0.6).toFixed(1) + " " + ex.toFixed(1) + " " + ey.toFixed(1), 0.7, gTronchi);
      rami.push([ex, ey]);
      rami.push([(rx + ex) / 2, (ry + ey) / 2 - 3]);
    }
    rami.push([bx + curva * 0.6, top]);

    // Le foglie: tonde con la punta, su un lungo picciolo (per questo tremano al vento)
    rami.forEach(function (pt) {
      var nf = 9 + Math.floor(caso() * 8);
      for (var k = 0; k < nf; k++) {
        var ang = tra(0, Math.PI * 2);
        var dist = tra(1, 13);
        var fx = pt[0] + Math.cos(ang) * dist, fy = pt[1] + Math.sin(ang) * dist * 0.8;
        var dim = tra(2.8, 4.6);
        var rot = tra(0, 360);
        var gf = el("g", { transform: "translate(" + fx.toFixed(1) + " " + fy.toFixed(1) + ") rotate(" + rot.toFixed(0) + ")" }, gFoglie);
        linea("M 0 0 L 0 " + (dim * 0.9).toFixed(1), 0.45, gf);
        var piena = caso() < 0.35;
        el("path", {
          d: "M 0 " + (-dim * 0.1).toFixed(1) + " C " + (-dim).toFixed(1) + " " + (-dim * 0.1).toFixed(1) + ", " + (-dim).toFixed(1) + " " + (-dim * 1.6).toFixed(1) +
            ", 0 " + (-dim * 2).toFixed(1) + " C " + dim.toFixed(1) + " " + (-dim * 1.6).toFixed(1) + ", " + dim.toFixed(1) + " " + (-dim * 0.1).toFixed(1) + ", 0 " + (-dim * 0.1).toFixed(1) + " z",
          fill: piena ? "currentColor" : "none", stroke: "currentColor", "stroke-width": 0.6, "fill-opacity": piena ? 0.85 : 0
        }, gf);
        if (!piena) linea("M 0 " + (-dim * 0.2).toFixed(1) + " L 0 " + (-dim * 1.7).toFixed(1), 0.35, gf);
      }
    });

    // Dal fusto scende la radice che si unisce al rizoma comune
    var rr = "M " + bx.toFixed(1) + " " + SUOLO + " C " + (bx + tra(-6, 6)).toFixed(1) + " " + (SUOLO + 12).toFixed(1) + ", " +
      (bx + tra(-10, 10)).toFixed(1) + " " + (RIZOMA - 10).toFixed(1) + ", " + (bx + tra(-4, 4)).toFixed(1) + " " + RIZOMA.toFixed(1);
    linea(rr, 1.6, gRadici);
  });

  // Il rizoma: una sola radice che unisce tutti i fusti
  var rz = "M " + (punti[0].x - 40).toFixed(1) + " " + (RIZOMA + 4).toFixed(1);
  punti.forEach(function (pt, i) {
    var cx = i === 0 ? pt.x - 20 : (punti[i - 1].x + pt.x) / 2;
    rz += " Q " + cx.toFixed(1) + " " + (RIZOMA + tra(-6, 8)).toFixed(1) + " " + pt.x.toFixed(1) + " " + (RIZOMA + tra(-2, 2)).toFixed(1);
  });
  rz += " Q " + (punti[punti.length - 1].x + 20).toFixed(1) + " " + (RIZOMA + 6).toFixed(1) + " " + (punti[punti.length - 1].x + 44).toFixed(1) + " " + (RIZOMA + 2).toFixed(1);
  linea(rz, 2.4, gRadici);
  // Tratteggio lungo il rizoma, come una radice incisa
  for (var tx = punti[0].x - 30; tx < punti[punti.length - 1].x + 36; tx += 5) {
    linea("M " + tx.toFixed(1) + " " + (RIZOMA - 1).toFixed(1) + " l 2 3", 0.4, gRadici);
  }

  // I polloni: giovani fusti che spuntano dalla radice comune
  for (var pp = 0; pp < punti.length - 1; pp++) {
    if (caso() < 0.35) continue;
    var sxp = (punti[pp].x + punti[pp + 1].x) / 2 + tra(-10, 10);
    var hp = tra(14, 34);
    linea("M " + sxp.toFixed(1) + " " + RIZOMA.toFixed(1) + " Q " + (sxp + tra(-5, 5)).toFixed(1) + " " + ((RIZOMA + SUOLO) / 2).toFixed(1) + " " + sxp.toFixed(1) + " " + SUOLO, 0.9, gRadici);
    linea("M " + sxp.toFixed(1) + " " + SUOLO + " L " + (sxp + tra(-2, 2)).toFixed(1) + " " + (SUOLO - hp).toFixed(1), 1, gTronchi);
    for (var pf = 0; pf < 5; pf++) {
      var py2 = SUOLO - hp + pf * hp * 0.16, ver = pf % 2 ? 1 : -1;
      var gp = el("g", { transform: "translate(" + (sxp + ver * 3).toFixed(1) + " " + py2.toFixed(1) + ") rotate(" + (ver * tra(30, 70)).toFixed(0) + ")" }, gFoglie);
      el("path", { d: "M 0 0 C -3 0, -3 -4.5, 0 -5.5 C 3 -4.5, 3 0, 0 0 z", fill: "none", stroke: "currentColor", "stroke-width": 0.6 }, gp);
    }
  }

  // Radichette che scendono dal rizoma, ramificate
  function radichetta(x0, y0, lung, ang, spess, livello) {
    var x1 = x0 + Math.cos(ang) * lung, y1 = y0 + Math.sin(ang) * lung;
    linea("M " + x0.toFixed(1) + " " + y0.toFixed(1) + " Q " + ((x0 + x1) / 2 + tra(-4, 4)).toFixed(1) + " " + ((y0 + y1) / 2).toFixed(1) + " " + x1.toFixed(1) + " " + y1.toFixed(1), spess, gRadici);
    if (livello < 3 && y1 < A - 22) {
      var figli = 1 + Math.floor(caso() * 2);
      for (var c = 0; c < figli; c++) radichetta(x1, y1, lung * tra(0.45, 0.7), ang + tra(-0.7, 0.7), spess * 0.65, livello + 1);
    }
  }
  for (var q = 0; q < 34; q++) {
    var qx = tra(punti[0].x - 30, punti[punti.length - 1].x + 30);
    radichetta(qx, RIZOMA + 2, tra(12, 26), Math.PI / 2 + tra(-0.6, 0.6), 0.8, 0);
  }

  // Didascalia da tavola
  if (opzioni.didascalia !== false) {
    var testo = el("text", { x: L / 2, y: A - 6, "text-anchor": "middle", fill: "currentColor", "font-style": "italic", "font-size": opzioni.dimensioneDidascalia || 16, "font-family": opzioni.carattere || "serif" });
    testo.textContent = opzioni.didascalia || "Populus tremuloides. Fusti diversi, una sola radice.";
  }
}
