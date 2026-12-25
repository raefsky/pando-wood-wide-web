/* Pando: la guida. Solo testo, la disegna app.js.
   Ogni capitolo ha un'icona del bosco, un «In breve» e poi qualche paragrafo in prosa.
   Le icone sono quelle di Pando: erbario, fusto, lente sulla foglia, lumaca, rondine,
   seme, lepre (le orme), nido (i dati al sicuro), favo (l'app). */
var GUIDA = [
  {
    id: "perche",
    icona: "ambito-lettura",
    titolo: "Perché Pando",
    breve: "Pando è nato dal mio modo di lavorare, e oggi è a disposizione di chi lavora in modo simile.",
    testo: [
      "Pando è nato da un bisogno mio. Porto avanti lavori molto diversi tra loro, che si intrecciano nella stessa settimana, e nessuna agenda riusciva a tenerli insieme nel modo giusto per me.",
      "Le app che provavo mi chiedevano di compilare liste e di dare a ogni cosa una priorità. La mia energia però cambia da un giorno all'altro, e scelgo cosa fare in base alla voglia del momento. Le idee non le annoto subito. Le lascio decantare, e quelle buone tornano da sole. Quasi sempre a farmi ripartire è una scadenza vicina. E a fine giornata sto bene quando ho fatto nascere qualcosa, più che quando ho chiuso dei compiti.",
      "C'era anche un problema più semplice. Le app che devo ricordarmi di aprire, dopo qualche giorno le dimentico. Volevo uno strumento che chiedesse poco, che si accorgesse da solo di cosa avevo toccato e che mi tenesse d'occhio le scadenze senza farmi sentire in colpa.",
      "Così è nato Pando. L'ho costruito prima per me, un passo alla volta. Poi mi sono accorto che il mio modo di lavorare non è così raro, e l'ho reso disponibile a tutti.",
      "Non sono uno sviluppatore, sono un appassionato di tecnologia. Il codice di Pando l'ho scritto con l'aiuto di Claude, un'intelligenza artificiale di Anthropic. Le idee invece sono mie, e anche l'ispirazione, il modo di lavorare da cui l'app è nata e ogni scelta su come deve essere e come deve comportarsi. Claude ha tradotto in codice quello che avevo in mente, e io ho provato, corretto e deciso ogni passo.",
      "Il nome viene da un bosco dello Utah. Sono migliaia di pioppi tremuli, e sottoterra sono un'unica pianta con un'unica radice. In latino «pando» vuol dire anche «mi espando». Nell'app ogni progetto è un albero di quel bosco, e tutti nascono dalla stessa radice, che sei tu.",
      "Per questo Pando non mette i lavori in fila per importanza e non tiene il conto di quelli rimasti indietro. Ti mostra come stanno i tuoi progetti e lascia a te la scelta. Le scadenze restano sempre in vista. Spostarne una costa un gesto e una riga di motivo, senza segni di colpa. E quello che fai nascere lo raccoglie nelle Orme.",
      "I dati stanno sul tuo computer e non vengono mandati a nessuno. Per lo stesso motivo Pando non legge il tuo calendario e non si collega ad altri servizi. Le date che vuoi tenere d'occhio le porti dentro tu, e così decidi tu cosa entra."
    ],
    firma: "Roberto Lanza"
  },
  {
    id: "bosco",
    icona: "fusto",
    titolo: "Il bosco e le fasi",
    breve: "Ogni progetto è un albero, e la sua forma dice a che punto è.",
    testo: [
      "In cima alla pagina c'è il bosco. Ogni progetto è un pioppo, piantato nell'ordine in cui l'hai creato, e tutti partono dalla stessa radice. Se passi sopra un albero si colora con il colore del suo ambito. Con un clic apri il progetto.",
      "Il bosco segue le stagioni. Un progetto che hai cambiato nell'ultima settimana cresce: in cima ha una fogliolina nuova, verde chiaro. Uno che non cambia da più di un mese è a riposo: l'albero è più leggero, quasi senza foglie, come d'inverno, e nell'elenco sta in fondo, sotto «A riposo, per ora». Riposare va bene, anche per i progetti. Basta toccarlo, anche solo con una nota, e torna come prima. Il giorno in cui un progetto arriva al frutto, sopra il suo albero volano i semi del pioppo.",
      "Perché proprio il pioppo? Il bosco di Pando, nello Utah, è fatto di pioppi tremuli, in latino _Populus tremuloides_. Sono decine di migliaia di fusti, ma sottoterra sono un'unica pianta con un'unica radice. Si chiamano tremuli perché le loro foglie tremano anche con un filo di vento. È l'immagine giusta per chi porta avanti tanti lavori diversi: in superficie sembrano alberi separati, ma crescono tutti dalla stessa radice, cioè da chi li fa crescere.",
      "Le fasi sono cinque e seguono la crescita di una pianta. Il seme è un'idea appena piantata, ancora sotto terra. Il germoglio è un lavoro che comincia a prendere forma. Il fusto è la parte lunga, quella in cui si lavora di più. Il fiore arriva quando il risultato si vede. Il frutto è un lavoro concluso, che resta nel bosco con una chioma leggera.",
      "Ogni tipo di progetto chiama le fasi a modo suo. Per un orto, per esempio, le fasi si chiamano semina, germoglio, crescita, fioritura e raccolto. Se le parole non ti tornano, nella scheda del progetto puoi cambiarle solo per quel progetto.",
      "La fase si cambia dalla scheda del progetto, con un clic sull'icona giusta. Non c'è un ordine obbligato. A volte un lavoro torna indietro, e va bene così.",
      "Sotto il bosco, accanto a «I tuoi ambiti», c'è un pallino colorato per ogni ambito. Gli ambiti sono le grandi aree del tuo lavoro. La prima volta che apri Pando scegli quelli che ti somigliano da una lista. Poi, da «Ambiti», in alto, li rinomini, li togli e ne crei di nuovi, con il nome, il colore e l'icona che preferisci."
    ]
  },
  {
    id: "oggi",
    icona: "ambito-scuola",
    titolo: "Oggi e il Focus",
    breve: "Ogni giorno scegli tu su cosa concentrarti, al massimo tre cose.",
    testo: [
      "Quando Pando è ancora vuoto, al posto di Oggi trovi «Da dove cominciare», con tre pulsanti grandi: un progetto, un'idea o una scadenza. Basta la prima cosa scritta, e il riquadro lascia il posto a Oggi.",
      "La sezione Oggi ha tre posti. Ogni mattina sono vuoti e li riempi tu, se vuoi, con un progetto, un ambito o una scadenza. Nessuno te li propone e non c'è un ordine. Sono le cose a cui vuoi dare attenzione in quella giornata, e possono cambiare quando cambia la voglia.",
      "Con «entra» su un posto, oppure con un clic su uno dei tuoi ambiti sotto il bosco, entri nel Focus. Il resto del bosco sbiadisce e le altre sezioni mostrano solo quello che riguarda la tua scelta. Una fascia in alto dice cosa stai guardando. Per uscire c'è «mostra tutto», oppure il tasto Esc.",
      "Accanto agli ambiti ci sono anche due voci diverse, cose da creare e cose da sistemare. Nella scheda di ogni progetto puoi segnare se è un lavoro in cui fai nascere qualcosa o uno in cui metti in ordine. Nelle giornate in cui hai voglia solo di una delle due cose, il Focus te le mostra tutte insieme, da qualsiasi ambito vengano.",
      "Se ricarichi la pagina, il Focus resta. Vale però solo per quel giorno: la mattina dopo Pando riparte da tutto il bosco."
    ]
  },
  {
    id: "progetti",
    icona: "ambito-artigianato",
    titolo: "I progetti e il prossimo passo",
    breve: "Un progetto nasce con un nome. Il resto lo aggiungi solo se serve.",
    testo: [
      "Con «+ progetto», nella sezione Sta crescendo, crei un progetto nuovo. Basta il nome; se vuoi, l'ambito e il primo passo. Il resto sta in «Altri dettagli», che si apre con un clic: il tipo, la fase, se è un lavoro da creare o da sistemare, le note.",
      "Il campo più utile è il prossimo passo, e per questo sta in cima alla scheda del progetto, subito sotto il nome. È una cosa piccola e concreta da fare la prossima volta, come «montare l'intro» o «scrivere la prima strofa». Quando l'hai fatta, «fatto» la toglie e puoi scrivere quella dopo. Avere pronto il primo gesto rende più facile ricominciare, soprattutto dopo qualche giorno di pausa. Per questo il campo ti chiede: dove ti fermi? È un biglietto per te, la prossima volta.",
      "Se riapri un progetto fermo da più di due settimane, sotto il prossimo passo trovi «Dove eri rimasto»: quando ci hai lavorato l'ultima volta, l'ultima riga delle note e i semi che lo aspettano. Non devi fare niente: è lì per aiutarti a ritrovare il filo, e sparisce da solo appena riprendi.",
      "In fondo alla scheda ci sono i semi del progetto: le idee che hai legato a lui nella Sementeria, o che sono cadute dal suo frutto. Con «+ seme» ne aggiungi una al volo.",
      "Nella scheda del progetto ci sono anche le note, che si salvano da sole mentre scrivi: accanto al titolo compare «salvato». E c'è la sezione «Dove sono i file». Lì indichi dove stanno i materiali: un link a un file in uno spazio online, oppure una cartella del computer. Pando non apre, non sposta e non cancella mai i tuoi file. Delle cartelle guarda solo la data dell'ultima modifica, e così capisce da solo quando ci hai lavorato. Nella versione web questo funziona in Chrome e in Edge, con il bottone «Scegli una cartella sul computer».",
      "Per aprire un progetto clicca il suo nome, oppure «apri →» a destra. Sotto ogni progetto leggi quando l'hai aggiornato l'ultima volta. È solo un'informazione, senza giudizio. I progetti arrivati al frutto escono dall'elenco ma restano nel bosco, e li ritrovi con «Progetti finiti, a frutto»."
    ]
  },
  {
    id: "scadenze",
    icona: "ambito-viaggi",
    titolo: "Scadenze, promemoria e date fisse",
    breve: "Le scadenze restano in vista. Spostarle si può, senza colpa.",
    testo: [
      "La sezione In arrivo mostra le scadenze più vicine. Una scadenza ha una data e, se serve, un'ora, un ambito e un progetto collegato. Puoi anche scrivere a chi l'hai promessa. Sapere che qualcuno la aspetta aiuta a non lasciarla scivolare.",
      "Una scadenza può avere dei promemoria che la precedono, piccole tappe come preparare una bozza una settimana prima e rileggerla due giorni prima. Una consegna lunga divisa così pesa meno, e si comincia prima senza accorgersene.",
      "Se una data cambia, la cambi e basta. Pando ti chiede una riga sul perché, solo se ti va. Lo spostamento resta scritto nella scadenza, per tua memoria, e non compare da nessun'altra parte.",
      "Le date fisse sono quelle decise da altri, come riunioni, consegne e appuntamenti. Con «+ date fisse», accanto al titolo «In arrivo», le scrivi tutte insieme per un ambito, una per riga. Se le hai già in un calendario, in fondo alla finestra puoi prenderle da un file del calendario (.ics) o da una tabella salvata come CSV. Ogni ambito può avere i suoi tipi di data, per esempio «consegna» o «visita»: per ciascuno scrivi cosa vuoi ricordarti e quanti giorni prima, e Pando te lo propone ogni volta.",
      "Pando non legge da solo il tuo calendario, e non è una dimenticanza. Collegarlo vorrebbe dire dargli accesso a tutti i tuoi impegni, anche a quelli che con il lavoro non c'entrano. Così invece dentro Pando entra solo quello che scegli tu.",
      "Quando apri Pando, se una scadenza è oggi o domani, compare un cenno in cima alla pagina, una volta al giorno. Si spegne dalle Impostazioni. Con l'app del Mac e con quella per Debian i promemoria arrivano anche a pagina chiusa, in una finestrella che sparisce da sola."
    ]
  },
  {
    id: "sementeria",
    icona: "seme",
    titolo: "La Sementeria",
    breve: "Le idee si piantano quando vuoi, senza obblighi.",
    testo: [
      "La Sementeria è il posto delle idee. Ci metti un seme, anche una riga sola, e se vuoi lo leghi a un ambito o a un progetto. Non ci sono contatori, e Pando non ti invita mai a riempirla.",
      "Molte idee hanno bisogno di tempo prima di diventare un lavoro. Nella Sementeria aspettano senza fretta, e quando una torna a farsi sentire la ritrovi lì. Se sei nel Focus, vedi solo i semi legati a quello che stai guardando.",
      "Quando un progetto arriva al frutto, nella sua scheda puoi lasciar cadere un seme. È un'idea nata da quel lavoro, che porta con sé il ricordo del progetto da cui viene."
    ]
  },
  {
    id: "orme",
    icona: "ambito-sport",
    titolo: "Le Orme",
    breve: "Le tracce di quello che hai fatto crescere, raccolte quasi da sole.",
    testo: [
      "Le Orme mettono insieme le tracce degli ultimi due mesi: un progetto che cambia fase, i file cambiati nelle cartelle dei progetti e le cose nate. Le cose nate le aggiungi tu, con «+ aggiungi»: una puntata uscita, un brano finito, una lezione che è andata bene.",
      "Non misurano quanto hai lavorato. Sono un diario che si scrive quasi da solo, utile soprattutto nelle settimane che sembrano vuote. Spesso, guardandole, si scopre che qualcosa è cresciuto lo stesso.",
      "Sotto «Oggi» c'è il seme del giorno. È una frase gentile su come vanno i tuoi giorni: quale ramo del bosco si è mosso di più, a cosa hai lavorato l'ultima volta, oppure un'idea della Sementeria che avevi dimenticato e che torna a farsi vedere. Non contiene numeri e non dà consigli. Se non ti serve, la spegni dalle Impostazioni."
    ]
  },
  {
    id: "dati",
    icona: "ambito-casa",
    titolo: "I tuoi dati e le copie",
    breve: "I dati restano sul tuo computer. Una copia ogni tanto li mette al sicuro.",
    testo: [
      "Nella versione web i dati stanno nella memoria del browser, solo su quel computer. Non passano da nessun server e nessuno li vede. Proprio per questo, se cancelli i dati del browser o cambi computer, non ci sono più. Una copia ogni tanto evita brutte sorprese.",
      "Dalla voce «Copie», in alto, oppure dalle Impostazioni, «Salva una copia sul computer» crea un file con la data nel nome, che il browser scarica. Tienilo dove vuoi, per esempio in una chiavetta o in uno spazio online (iCloud Drive, Google Drive, OneDrive, Dropbox o kDrive). «Rimetti i dati da una copia salvata» fa il contrario. Prima di sostituire i dati, Pando scarica quelli di adesso in un altro file, così non si perde niente.",
      "In Chrome e in Edge puoi scegliere una cartella per la copia automatica. Pando ci salva una copia al giorno e ne tiene sette, una per ogni giorno della settimana, rinnovandole. Se la cartella si sincronizza online, le copie viaggiano da sole.",
      "Per sicurezza, ogni volta che riapri il browser lui chiede di nuovo il permesso per le cartelle che hai scelto, quella delle copie e quelle dei progetti. È normale e non vuol dire che qualcosa non va: Pando te lo ricorda con un avviso, e basta un clic su «Permetti».",
      "Pando ti ricorda la copia di rado, quando è passato il tempo che hai scelto, e mai più di una volta a settimana. Se la copia automatica funziona, il promemoria tace.",
      "Con la stessa copia porti Pando su un altro computer o in un altro browser. Ricorda però che ogni Pando tiene i suoi dati: quello che scrivi in uno compare nell'altro solo quando ci riprendi una copia."
    ]
  },
  {
    id: "app",
    icona: "ambito-app",
    titolo: "Installare Pando, toglierlo, sul Mac e su Linux",
    breve: "Puoi installarlo come un'app e toglierlo quando vuoi. Per il Mac e per Debian esiste anche una versione con un piccolo programma.",
    testo: [
      "Pando si apre in qualsiasi browser, ma installato si usa meglio. In Chrome ed Edge lo installi dalle Impostazioni di Pando. In Safari sul Mac usi il menu File e «Aggiungi al Dock». Su iPad e iPhone tocchi il tasto Condividi e poi «Aggiungi alla schermata Home». Installato, si apre in una finestra sua e funziona anche senza internet. Dal giorno dopo il primo uso, Pando te lo propone una volta sola, con un avviso in alto.",
      "Se un giorno vuoi toglierlo, prima salva una copia dei dati dalle Impostazioni. Poi, in Chrome e in Edge, apri Pando installato, scegli il menu con i tre puntini in alto a destra e disinstallalo. Lo trovi anche nella pagina chrome://apps o edge://apps. Il browser ti chiede se cancellare anche i dati: dì di sì solo se li vuoi davvero cancellare. In Safari sul Mac trascini Pando WWW nel Cestino, dalla cartella Applicazioni della tua cartella Inizio. Su iPad e iPhone tieni premuta l'icona e scegli di eliminarla. In Safari i dati dell'app installata se ne vanno insieme all'app.",
      "Se usi Safari, installarlo conta ancora di più. Safari può cancellare i dati dei siti che non apri per una settimana, ma non quelli delle app installate.",
      "Chrome ed Edge possono anche aprire Pando quando accendi il computer. Lo scegli nelle opzioni dell'app, dalla pagina chrome://apps o edge://apps.",
      "Il testo più grande si accende con un clic, in alto a destra, accanto alla musica. Nelle Impostazioni trovi anche cinque tavolozze di colori presi dalla natura. In alto a destra c'è la musica di sottofondo, un vento leggero con poche note, da accendere se ti aiuta a concentrarti.",
      "Esiste anche una versione di Pando come app del Mac. Ha un piccolo programma che lavora in sottofondo: guarda da solo le cartelle dei progetti, manda i promemoria anche a pagina chiusa e può accendersi con il Mac. È ancora in prova, e il suo codice sta nello stesso posto di questa pagina, su GitHub.",
      "Per Linux c'è un pacchetto per Debian 13, con lo stesso piccolo programma. Si scarica dalla pagina delle release, su GitHub, e poi Pando compare nel menu delle applicazioni."
    ]
  }
];
