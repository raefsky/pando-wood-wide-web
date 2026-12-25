# Pando Wood Wide Web

Pando è un quaderno di campo per i tuoi progetti. Ogni progetto è un albero che cresce, dal seme al
frutto, e tutti gli alberi nascono dalla stessa radice, come Pando, il bosco di pioppi dello Utah che
sottoterra è un'unica pianta.

Il nome di questa versione è un gioco di parole: il *Wood Wide Web* è la rete di funghi che sottoterra
collega gli alberi di un bosco. Qui è anche la rete vera, quella del web.

## Usarlo

Pando si apre nel browser, a questo indirizzo:

**https://raefsky.github.io/pando-wood-wide-web/**

Non serve iscriversi e non serve installare niente. Se vuoi, puoi installarlo come un'app: in Chrome
ed Edge dalle Impostazioni di Pando, in Safari sul Mac dal menu File con «Aggiungi al Dock», su iPad e
iPhone con il tasto Condividi e «Aggiungi alla schermata Home». Installato, si apre in una finestra sua
e funziona anche senza internet.

Per toglierlo, salva prima una copia dei dati (vedi sotto). Poi in Chrome ed Edge lo disinstalli dal
menu con i tre puntini della sua finestra, in Safari sul Mac trascini «Pando WWW» nel Cestino dalla
cartella Applicazioni della tua cartella Inizio, su iPad e iPhone tieni premuta l'icona e la elimini.

## Su Debian

Per Debian 13 c'è un pacchetto, nella pagina delle
[release](https://github.com/raefsky/pando-wood-wide-web/releases). Scaricato il file, si installa dal
Terminale, nella stessa cartella:

```
sudo apt install ./pando_1.1_all.deb
```

Pando compare nel menu delle applicazioni e si apre nel browser, ma i dati stanno in un file, nella
cartella `~/.local/share/pando`. In più guarda le date delle cartelle dei progetti e manda i promemoria
anche a pagina chiusa. Per toglierlo: `sudo apt remove pando`.

## I tuoi dati

Nella pagina web i dati restano solo nel tuo browser, sul tuo computer. Non vanno su nessun server e nessuno li vede,
nemmeno l'autore di Pando.

Proprio per questo conviene farne ogni tanto una copia: dalle Impostazioni, «Salva una copia sul computer» crea
un file con la data nel nome. Con lo stesso file puoi riprendere i dati, anche su un altro computer.
In Chrome ed Edge Pando può fare da solo una copia al giorno in una cartella che scegli tu.

## Cosa sa fare

- **Oggi**: fino a tre posti per le cose su cui vuoi concentrarti, scelti da te ogni giorno.
- **Il bosco**: un albero per progetto, che cambia con le fasi (seme, germoglio, fusto, fiore, frutto).
- **Focus**: guardi un ambito o un progetto alla volta, il resto si fa da parte.
- **In arrivo**: le scadenze vicine, con le tappe intermedie, senza rosso.
- **Sementeria**: le idee, come semi da piantare quando vuoi.
- **Orme**: quello che è nato, cresciuto o è stato aggiornato negli ultimi giorni.

Pando non fa classifiche, non conta i giorni persi e non ti rimprovera.

## Com'è

I progetti, le scadenze e le idee di queste immagini sono inventati, solo per esempio.

**La prima apertura.** Scegli gli ambiti che ti somigliano, da una lista. Poi li cambi quando vuoi.

![La scelta degli ambiti alla prima apertura](immagini/scelta.jpg)

**La pagina principale.** In alto il bosco, che segue le stagioni dei progetti: chi cresce ha una
fogliolina verde in cima, chi riposa da più di un mese è più chiaro e sta in fondo all'elenco. Poi Oggi,
con il seme del giorno, una frase gentile che a volte riporta un'idea dimenticata. Poi i progetti, le
scadenze in arrivo e le orme degli ultimi giorni.

![La pagina principale di Pando](immagini/casa.jpg)

**Un progetto.** In cima, grande, il prossimo passo: la risposta a «cosa faccio adesso?». Se il progetto
è fermo da qualche settimana, sotto c'è «Dove eri rimasto», con l'ultima riga delle note e i semi che lo
aspettano. Poi la fase di crescita, le note, dove sono i file, le scadenze e le idee legate al progetto.

![La pagina di un progetto](immagini/progetto.jpg)

**Il Focus su un ambito.** Si guarda solo l'orto: gli altri alberi sbiadiscono e il resto si fa da
parte.

![Il Focus sull'ambito Orto e giardino](immagini/focus.jpg)

**La Guida.** Racconta come funziona Pando e perché è nato.

![La Guida dentro Pando](immagini/guida.jpg)

## Cosa c'è in questo repository

- `web/`: la pagina di Pando. È tutto quello che va sul sito.
- `pando.py`, `promemoria.py`, `attivita.py`: una versione di Pando come app del Mac, con un piccolo
  programma in Python che tiene i dati in un file e guarda le cartelle dei progetti. È ancora in prova.
- `linux.py`, `costruisci_deb.py`: quello che cambia su Linux, e la costruzione del pacchetto per Debian.
- `prove/`, `note/`: le prove del pacchetto su un Debian 13 usa e getta, e le note delle release.
- `icona/`: i disegni dell'icona.
- `immagini/`: le immagini di questa pagina.
- `.github/workflows/`: la pubblicazione automatica del sito, e la prova e la release del pacchetto Debian.

## Chi l'ha fatto

Non sono uno sviluppatore, sono un appassionato di tecnologia. Il codice di Pando l'ho scritto con
l'aiuto di Claude, un'intelligenza artificiale di Anthropic. Le idee, l'ispirazione, il modo di lavorare
da cui Pando è nato e ogni scelta su come deve essere e comportarsi sono mie. La storia completa è nella
Guida, dentro l'app.

## Com'è fatto

Tutto è scritto con HTML, CSS e JavaScript semplici, e con la sola libreria standard di Python. Niente
framework e niente servizi esterni.

## Licenza

Il codice e i disegni di Pando sono distribuiti con la licenza **PolyForm Noncommercial 1.0.0**
(vedi `LICENSE`).

**Si possono usare gratis** per scopi non commerciali: uso personale, studio, hobby, scuole e altri
istituti educativi, enti di beneficenza, ricerca e pubblica amministrazione. Si può anche copiare,
modificare e condividere, conservando la licenza e l'avviso di copyright.

**Serve un accordo con l'autore** per usi commerciali, per esempio vendere Pando o includerlo in un
prodotto o in un corso a pagamento. Per chiederlo, si apre una segnalazione (*Issue*) in questo
repository.

**Nome e icona.** La licenza riguarda il codice e i disegni, non il nome «Pando» né l'icona (la foglia
di pioppo con la radice), che restano riservati all'autore. Chi distribuisce una versione modificata è
libero di farlo, ma deve darle un nome e un'icona diversi, così che non possa essere scambiata per
questa. Usare Pando, studiarlo e parlarne citandone il nome va sempre bene.

© 2026 Roberto Lanza
