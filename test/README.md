# Collaudi automatici (suite di regressione)

Questi script simulano l'app in un DOM senza browser (jsdom) e verificano le
regole di business e i casi critici (cancellazione reversibile, conteggi e
soglie, export, date locali). Non sono librerie dell'app: l'app resta senza
dipendenze e senza build (i bundle di test vivent solo in /tmp).

## Prerequisiti (una volta sola)

    npm install --no-save esbuild jsdom

oppure mettili in `/tmp/node_modules` e lancia con `NODE_PATH=/tmp/node_modules`.
Serve Node >= 18.

## Esecuzione di tutte le suite

    sh test/run.sh

Lo script costruisce i bundle di test in /tmp, lancia tutte le suite con
`TZ=Europe/Rome` e stampa PASS/FAIL per ogni controllo. Se una suite fallisce
l'uscita ha codice != 0 e stampa `ALMENO UNA SUITE FALLITA`; se tutto passa
stampa `TUTTE LE SUITE PASSATE`.

## Cosa copre ogni suite

- `reg-statico.js` — controlli statici: selettori CSS `#lenzuolo`/`#lenzuolo-so`
  sempre accoppiati (regola anti "pagina rossa", ereditata da Mestre), coppia
  APP_VERSION/CACHE (`turnario-pg-v` + versione), id JS↔HTML, tagli Portogruaro
  (no sync.js, no lock.js, no Sala Operativa, no credenziali cloud, chiave
  `turnario-pg-v1`, `SOGLIA_AUTISTI_MIN` placeholder), menu causali senza SO/RP,
  colore L verde con bordo nero, seed marcato FITTIZIO e senza cognomi reali.
- `reg-motore.mjs` — motore dei turni: baseline (ancora PROVVISORIA 2026-09-01 =
  D A3: 2026 → 183 turni, 2027 → 182), campioni fissi per data, invarianti
  delta%4, `attivoIn` con dal/al/eliminato.
- `reg-conteggi-soglie.js` — righe di conteggio del lenzuolo (solo PERSONALE IN
  TURNO e AUTISTI 3°/4° IN SEDE) con valori attesi; due scenari: soglia
  `SOGLIA_AUTISTI_MIN = null` (nessun rosso, nessun banner) e soglia 5 (bundle
  variante generato da run.sh: cella rossa sotto 5, banner unico con data e
  motivo, visibile solo dopo l'inserimento di una causale, chiudibile con X).
- `reg-cancellazione.js` — cancellazione reversibile del personale (flag,
  archivio intatto, causali conservate), filtro Home, recupero dal modale,
  omonimi (recupero dell'uscito, doppione attivo con nome diverso, annullo).
- `reg-export-excel.js` — export Excel SpreadsheetML valido con solo il foglio
  Presenze (niente Sala Operativa, niente vecchie righe di conteggio), causali
  e nominativi presenti, backup JSON valido + promemoria registrato, e guard:
  un backup vuoto non sovrascrive mai un archivio pieno.
- `reg-oggi.mjs` — `todayIso` usa la DATA LOCALE (Europe/Rome): alle 00:30
  italiane la data UTC e' ancora ieri e il lenzuolo non deve spostarsi.

In CI (GitHub Actions, `.github/workflows/collaudi.yml`, job `collaudi`) le
suite girano a ogni push/PR su main: se una suite fallisce la check diventa
rossa. Il nome del job va tenuto allineato al ruleset di protezione di main
(vedi CONTINUITA.md).

## Convenzioni

- jsdom con `runScripts: 'outside-only'`, bundle valutato con `window.eval`
  (suite `.js`) oppure bundle ESM importato direttamente (suite `.mjs`).
- Stub di alert/confirm/prompt/scrollIntoView; localStorage pre-popolato con
  la chiave `turnario-pg-v1`.
- Le suite lanciano `process.exit(1)` se un controllo fallisce.
- `run.sh` costruisce anche un bundle variante con `SOGLIA_AUTISTI_MIN = 5`
  (copia di `js/` in /tmp con config patchata) per collaudare il percorso
  "soglia decisa" dell'allarme autisti.
