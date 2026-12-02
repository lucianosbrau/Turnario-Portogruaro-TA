# Turnario TA — Portogruaro (PWA)

**Sito pubblicato (GitHub Pages):** https://lucianosbrau.github.io/Turnario-Portogruaro-TA/

Gestione presenze e turni del Turno TA del Distaccamento di Portogruaro,
derivata dall'app di Mestre (`lucianosbrau/Turnario-TA-Mestre`, v1.5.1) ma per
un **solo PC**: niente sincronizzazione multi-dispositivo, niente cloud.
Tutti i dati restano nel browser di quel PC; la protezione contro la perdita di
dati è la **copia di sicurezza JSON** (pulsante "Esporta / Copia di sicurezza",
con promemoria periodico in pagina) da tenere anche su una cartella di rete, se
esiste. Sito pubblicato: GitHub Pages da `main`.

## Come funziona

- **Pagina principale (Personale)**
  - Anno di riferimento memorizzato tra le sessioni.
  - Elenco del personale con grado, RP (salto turno), specializzazioni e
    periodo di validità (dal / al). Chi esce dal turno resta in archivio.
  - Nella scheda persona i campi obbligatori sono solo cognome e nome.
  - Omonimi: se il nominativo esiste già e la persona è uscita, l'app offre di
    recuperarla (storico presenze intatto); se è ancora in servizio, chiede un
    nome diverso.
  - Filtro "Solo personale in servizio oggi" (di default attivo).
  - Pulsanti: Presenze, Inserisci personale, Cancella personale (reversibile),
    Cambio RP (definitivo, con decorrenza e storico), Esporta / Copia di
    sicurezza, Importa backup, Ripristina copia di sicurezza, Cambia password
    di accesso.
- **Password in ingresso**: al primo avvio si sceglie una password (minimo 4
  caratteri); da lì l'app si apre solo con quella password. È un lucchetto di
  cortesia sul browser del PC, non una cifratura dei dati.
- **Promemoria esportazione a inizio mese**: scritta rossa in landing (una volta
  al mese) + **popup all'accesso per i primi 7 giorni del mese** che ricorda di
  esportare Excel e copia di sicurezza JSON.
- **Pagina Presenze (il "lenzuolo")**
  - Tutto l'anno in orizzontale, 12 mesi in fila, nomi fissi a sinistra,
    intestazioni sticky, colonne colorate per salto turno (palette Excel).
  - Le celle RP (riposo) sono calcolate dal salto turno. Clicca una cella per
    assegnare una causale: **L** (licenza), **Mis** (missione), **M** (malattia), **R** (rinforzo),
    **1** (vigile prima), **2** (vigile botte), **A1** (autista prima), **A2** (autista botte),
    **RM** (rinforzo Mestre). Le causali 1/2/A1/A2 sono "neutre": non alterano
    alcun conteggio. **RM** serve sulle righe del personale di rinforzo: senza RM
    il rinforzo non rientra in alcun conteggio; con RM sì.
  - Pulsante **Stampa**: scegli i mesi da stampare — ogni mese esce su un proprio
    foglio A4 (intestazione, nominativi a sinistra, colonne del mese, riepilogo
    L / L estive / R a destra, celle colorate in caso di causale e in basso le
    righe di conteggio PERSONALE IN TURNO e AUTISTI 3°/4° IN SEDE).
  - **Esporta Excel**: dalla stessa finestra scegli i mesi da includere (di default
    tutto l'anno); la copia di sicurezza JSON resta sempre completa.
    Ogni azione su una cella è registrata con data e ora: passando col mouse
    sulla cella e fermandosi mezzo secondo appare la nota con il riepilogo
    delle azioni fatte su quella cella.
  - La colonna RP di ogni mese cambia il salto turno di quella persona solo per
    quel mese (eccezione, non tocca l'archivio).
  - Righe di conteggio a fondo foglio: **PERSONALE IN TURNO** e **AUTISTI 3°/4°
    IN SEDE**; con meno di 2 autisti presenti la cella diventa rossa e appare
    un unico banner con data e motivo delle criticità future, chiudibile con la X.
  - In basso: **Aggiungi personale di rinforzo** (riga sotto il personale di
    sede) ed elimina rinforzo.
  - Colonne TOT per persona: L, L estive, R.
- **Esporta**: Excel (foglio Presenze, file .xml SpreadsheetML) e backup JSON
  completo da usare con Importa. Un backup vuoto non sovrascrive mai un
  archivio pieno.
- **Nessuna Sala Operativa**: la pagina e i rinforzi esterni di Mestre non
  esistono in questa versione.
- **Grafica**: font Titillium Web (SIL OFL, self-hosted in `fonts/`), icona
  `icons/icon.svg`; `icons/logo.png`, se caricato, viene mostrato
  automaticamente (il logo ufficiale del Corpo non va committato in un repo
  pubblico).

## Dati personali e backup

Nel repository ci sono **solo nome e cognome** del personale (autorizzato dal
committente per questo progetto): il seed in `js/seed-data.js`. Nessun altro
dato personale nel codice, nei test o nelle PR. Tutti i dati di lavoro
(causali, RP, impostazioni, rinforzi) vivono **solo nel browser del PC del
turno**: se si cancella la cache del browser o si cambia PC l'app riparte dal
seed — per non perdere nulla, esporta a ogni inizio mese (l'app lo ricorda con
un avviso) e tieni il JSON di sicurezza su disco o cartella di rete.

## Collaudi

`sh test/run.sh` esegue tutte le suite di regressione (vedi `test/README.md`);
in CI gira il job `collaudi` a ogni PR su main (`.github/workflows/collaudi.yml`).

## Rilasci

- `APP_VERSION` in `js/config.js` e `CACHE` in `sw.js` si incrementano insieme
  (`turnario-pg-v<versione>`).
- Mai push diretti su main: branch `vibe/<slug>` → PR → CI verde → merge; il
  ruleset su main (verificato via API) impone PR + check `collaudi` + no force
  push + no deletion.
- Ogni versione importante ha una nota in `CONTINUITA.md`.
