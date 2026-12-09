/* Pando, il sottofondo.
   Un paesaggio sonoro calmo, suonato dalla pagina stessa (nessun file, nessun brano
   di altri): un fruscio leggero di foglie, qualche uccello lontano, un tappeto
   di accordi tenuti e, ogni tanto, poche note morbide in uno spazio ampio. Non si ripete mai uguale.
   Parte spento. La scelta (acceso o no, volume) resta in questo browser.
   I browser non lasciano partire un suono da solo: se era acceso, riparte al primo
   clic o tasto nella pagina. */
"use strict";

var Sottofondo = (function () {
  var ctx = null, uscita = null, attivo = false, timer = [];
  var volume = 0.5;
  var GUADAGNO = 2.5; // il cursore a metà dà un volume basso ma udibile
  function livello() { return Math.max(0.0001, volume * GUADAGNO); }

  function leggi(chiave, base) { try { var v = localStorage.getItem(chiave); return v === null ? base : v; } catch (e) { return base; } }
  function scrivi(chiave, v) { try { localStorage.setItem(chiave, v); } catch (e) { /* va bene lo stesso */ } }
  function caso(a, b) { return a + Math.random() * (b - a); }
  function dopo(ms, fn) { var t = setTimeout(function () { if (attivo) fn(); }, ms); timer.push(t); return t; }

  // Rumore "rosa": il fruscio di base del vento
  function rumore(secondi) {
    var n = Math.floor(ctx.sampleRate * secondi), buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = buf.getChannelData(c), b0 = 0, b1 = 0, b2 = 0;
      for (var i = 0; i < n; i++) {
        var w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048;
        d[i] = (b0 + b1 + b2 + w * 0.02) * 0.6;
      }
    }
    return buf;
  }

  // Il vento fra le foglie: solo il fruscio alto e leggero, che sale e scende piano.
  // Niente toni bassi e niente tremolio ritmico (davano un rumore da treno).
  function vento() {
    var fonte = ctx.createBufferSource();
    fonte.buffer = rumore(8); fonte.loop = true;
    var basso = ctx.createBiquadFilter(); basso.type = "highpass"; basso.frequency.value = 1800; basso.Q.value = 0.5;
    var alto = ctx.createBiquadFilter(); alto.type = "lowpass"; alto.frequency.value = 5000; alto.Q.value = 0.3;
    var raffica = ctx.createGain(); raffica.gain.value = 0.012;
    fonte.connect(basso); basso.connect(alto); alto.connect(raffica); raffica.connect(uscita);
    fonte.start();
    (function muovi() {
      var t = ctx.currentTime, dur = caso(8, 16);
      raffica.gain.linearRampToValueAtTime(caso(0.004, 0.022), t + dur);
      basso.frequency.linearRampToValueAtTime(caso(1500, 2400), t + dur);
      dopo(dur * 1000, muovi);
    })();
  }

  // Un uccello lontano: due o tre cinguettii brevi, da un lato
  function uccello() {
    var t = ctx.currentTime + 0.05, quanti = 2 + Math.floor(Math.random() * 3), alto = caso(2600, 4200);
    var pan = ctx.createStereoPanner(); pan.pan.value = caso(-0.8, 0.8); pan.connect(uscita);
    for (var k = 0; k < quanti; k++) {
      var o = ctx.createOscillator(), g = ctx.createGain(), inizio = t + k * caso(0.16, 0.28), dur = caso(0.07, 0.14);
      o.type = "sine";
      o.frequency.setValueAtTime(alto * caso(0.9, 1.05), inizio);
      o.frequency.exponentialRampToValueAtTime(alto * caso(1.15, 1.4), inizio + dur * 0.6);
      o.frequency.exponentialRampToValueAtTime(alto * caso(0.8, 0.95), inizio + dur);
      g.gain.setValueAtTime(0.0001, inizio);
      g.gain.exponentialRampToValueAtTime(0.035, inizio + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, inizio + dur);
      o.connect(g); g.connect(pan); o.start(inizio); o.stop(inizio + dur + 0.05);
    }
    dopo(caso(9000, 26000), uccello);
  }

  // Uno spazio ampio: un riverbero lungo, fatto qui (rumore che si spegne piano)
  var spazio = null;
  function preparaSpazio() {
    var secondi = 4.5, n = Math.floor(ctx.sampleRate * secondi), buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = buf.getChannelData(c);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    }
    var conv = ctx.createConvolver(); conv.buffer = buf;
    spazio = ctx.createGain(); spazio.gain.value = 0.55;
    spazio.connect(conv); conv.connect(uscita);
  }

  // Le note: una scala pentatonica in re, morbida, con un'eco lunga
  var SCALA = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99];
  var eco = null;
  function preparaEco() {
    var ritardo = ctx.createDelay(2); ritardo.delayTime.value = 0.75;
    var ritorno = ctx.createGain(); ritorno.gain.value = 0.4;
    var morbido = ctx.createBiquadFilter(); morbido.type = "lowpass"; morbido.frequency.value = 1600;
    eco = ctx.createGain(); eco.gain.value = 0.45;
    eco.connect(ritardo); ritardo.connect(morbido); morbido.connect(ritorno); ritorno.connect(ritardo);
    morbido.connect(uscita); morbido.connect(spazio);
  }
  function suona(freq, quando, forza, durata) {
    var o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o2.type = "sine";
    o.frequency.value = freq; o2.frequency.value = freq * 2.003;
    var g2 = ctx.createGain(); g2.gain.value = 0.15;
    g.gain.setValueAtTime(0.0001, quando);
    g.gain.exponentialRampToValueAtTime(forza, quando + 0.9);
    g.gain.exponentialRampToValueAtTime(0.0001, quando + durata);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(uscita); g.connect(eco); g.connect(spazio);
    o.start(quando); o2.start(quando); o.stop(quando + durata + 0.1); o2.stop(quando + durata + 0.1);
  }
  function note() {
    var t = ctx.currentTime + 0.05;
    var i = Math.floor(Math.random() * SCALA.length);
    suona(SCALA[i], t, 0.055, caso(6, 9));
    if (Math.random() < 0.35) suona(SCALA[(i + 2) % SCALA.length] / (i + 2 >= SCALA.length ? 2 : 1), t + caso(0.6, 1.4), 0.04, caso(6, 9));
    dopo(caso(6000, 12000), note);
  }

  // Il tappeto: un accordo tenuto, molto piano, che respira e cambia lentamente
  var ACCORDI = [
    [146.83, 220.00, 329.63],   // re, la, mi
    [130.81, 196.00, 293.66],   // do, sol, re
    [164.81, 246.94, 369.99],   // mi, si, fa diesis
    [146.83, 220.00, 369.99]    // re, la, fa diesis
  ];
  var quale = 0;
  function tappeto() {
    var t = ctx.currentTime + 0.05, dur = caso(22, 32), voci = ACCORDI[quale];
    quale = (quale + 1 + Math.floor(Math.random() * 2)) % ACCORDI.length;
    var filtro = ctx.createBiquadFilter(); filtro.type = "lowpass"; filtro.Q.value = 0.4;
    filtro.frequency.setValueAtTime(400, t);
    filtro.frequency.linearRampToValueAtTime(900, t + dur / 2);
    filtro.frequency.linearRampToValueAtTime(400, t + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.022, t + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    filtro.connect(g); g.connect(uscita); g.connect(spazio);
    voci.forEach(function (f) {
      [-3, 3].forEach(function (cents) {
        var o = ctx.createOscillator(); o.type = "triangle";
        o.frequency.value = f; o.detune.value = cents;
        o.connect(filtro); o.start(t); o.stop(t + dur + 0.1);
      });
    });
    // Il prossimo parte prima che questo finisca, così non c'è mai silenzio di colpo
    dopo((dur - 8) * 1000, tappeto);
  }

  function accendi() {
    if (attivo) return;
    if (!ctx) {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      ctx = new C();
    }
    if (ctx.state === "suspended") ctx.resume();
    attivo = true;
    uscita = ctx.createGain(); uscita.gain.value = 0.0001; uscita.connect(ctx.destination);
    uscita.gain.exponentialRampToValueAtTime(livello(), ctx.currentTime + 2.5);
    preparaSpazio();
    preparaEco();
    vento();
    dopo(caso(3000, 8000), uccello);
    dopo(2500, note);
    dopo(500, tappeto);
    scrivi("pando-sottofondo", "1");
    aggiorna();
  }

  function spegni() {
    if (!attivo) return;
    attivo = false;
    timer.forEach(clearTimeout); timer = [];
    var vecchia = uscita, t = ctx.currentTime;
    vecchia.gain.cancelScheduledValues(t);
    vecchia.gain.setValueAtTime(Math.max(0.0001, vecchia.gain.value), t);
    vecchia.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    // Dopo la dissolvenza si chiude tutto: un contesto nuovo alla prossima accensione
    var vecchioCtx = ctx; ctx = null;
    setTimeout(function () { vecchioCtx.close(); }, 1700);
    scrivi("pando-sottofondo", "0");
    aggiorna();
  }

  function cambiaVolume(v) {
    volume = Math.min(1, Math.max(0, v));
    scrivi("pando-sottofondo-volume", String(volume));
    if (attivo && ctx) uscita.gain.setTargetAtTime(livello(), ctx.currentTime, 0.2);
  }

  function aggiorna() {
    var b = document.getElementById("sottofondo"), r = document.getElementById("volume-sottofondo");
    if (!b) return;
    b.setAttribute("aria-pressed", String(attivo));
    b.textContent = attivo ? "♪ musica di sottofondo accesa" : "♪ musica di sottofondo";
    r.hidden = !attivo;
  }

  function avvia() {
    volume = parseFloat(leggi("pando-sottofondo-volume", "0.5")) || 0.5;
    var b = document.getElementById("sottofondo"), r = document.getElementById("volume-sottofondo");
    if (!b) return;
    r.value = Math.round(volume * 100);
    b.onclick = function (e) { e.stopPropagation(); if (attivo) spegni(); else accendi(); };
    r.oninput = function () { cambiaVolume(r.value / 100); };
    aggiorna();
    // Se l'avevi lasciato acceso, riparte al primo gesto nella pagina
    if (leggi("pando-sottofondo", "0") === "1") {
      var primo = function (e) {
        document.removeEventListener("pointerdown", primo, true);
        document.removeEventListener("keydown", primo, true);
        if (e.target && e.target.id === "sottofondo") return; // ci pensa il bottone
        accendi();
      };
      document.addEventListener("pointerdown", primo, true);
      document.addEventListener("keydown", primo, true);
    }
  }

  return { avvia: avvia, accendi: accendi, spegni: spegni, attivo: function () { return attivo; } };
})();

Sottofondo.avvia();
