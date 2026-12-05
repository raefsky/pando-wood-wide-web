/* Pando: si legge prima di tutto il resto, così la pagina nasce già con il testo
   della grandezza scelta, senza saltare. La scelta vera sta nelle impostazioni
   di Pando; qui ne resta una copia per partire subito. */
try {
  if (localStorage.getItem("pando-testo-grande") === "1") document.documentElement.classList.add("testo-grande");
} catch (e) { /* senza memoria si parte dal testo normale */ }
