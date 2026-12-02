# CONTINUITÀ — Turnario TA Portogruaro

Documento operativo per chiunque riprenda lo sviluppo dell'app. Contiene le
decisioni prese, i punti aperti col committente, l'architettura e le convenzioni
di rilascio. Aggiornarlo a ogni modifica importante.

Ultima versione pubblica: **1.7.0** (PR #1–#4, #6, #7 merged su main). In sviluppo: **1.8.0**.

## Verbale di release 1.8.0 (in PR #8)

- **Export Excel con selezione mesi**: la finestra "Esporta / Copia di sicurezza"
  ora ha i 12 mesi da spuntare (tutti spuntati di default = anno intero);
  "Esporta Excel" include solo i mesi selezionati. La copia JSON resta sempre completa.
- **Stampa con riempimento e conteggi**: i fogli A4 ora hanno le celle colorate
  come nel lenzuolo in caso di causale (print-color-adjust: exact) e in fondo
  le righe di conteggio PERSONALE IN TURNO e AUTISTI 3°/4° IN SEDE (rossa sotto
  soglia 2), calcolate come nel lenzuolo (rinforzi contati solo con RM).
- **Versione**: `APP_VERSION = "1.8.0"` + `CACHE = "turnario-pg-v1.8.0"`.
- **Come verificato**: `sh test/run.sh` → `TUTTE LE SUITE PASSATE` (169 PASS,
  exit 0): export solo Marzo (niente 2027-01/2027-06 nell'XML), stampa Giugno
  con cella v-L e righe di conteggio.

## Verbale di release 1.7.0 (merged in PR #7)

- **Causale RM (Rinforzo Mestre)**: in `CAUSALI`, legenda, colori. Regola del
  committente: il **personale di rinforzo aggiunto col pulsante NON rientra in
  alcun conteggio** (PERSONALE IN TURNO, AUTISTI, export), **a meno che la sua
  cella non abbia RM** — con RM il rinforzo viene contato. Testato: senza RM
  14/07 resta 4, con RM su cella del rinforzo diventa 5.
- Include anche il test di regressione M (autista in malattia non contato) della
  PR #5, che viene chiusa come inclusa qui.
- **Versione**: `APP_VERSION = "1.7.0"` + `CACHE = "turnario-pg-v1.7.0"`.
- **Come verificato**: `sh test/run.sh` → `TUTTE LE SUITE PASSATE` (163 PASS, exit 0).

## Verbale di release 1.6.0 (in PR #6)

- **Causali neutre 1 / 2 / A1 / A2** (Vigile prima, Vigile botte, Autista prima,
  Autista botte): in `CAUSALI` + `CAUSALI_NEUTRE`; **non alterano alcun conteggio**
  (PERSONALE IN TURNO e AUTISTI le trattano come cella vuota) — testato.
- **Pulsante "Stampa"** in pagina Presenze: finestra con i 12 mesi da spuntare;
  ogni mese è impaginato su un proprio foglio A4 (page-break), con intestazione
  "Turnario TA — Portogruaro — Presenze <mese> <anno>", nominativi a sinistra,
  colonne solo del mese e a destra il riepilogo L / L estive / R. Una stampa per
  turno di stampa, un foglio per mese selezionato.
- **Versione**: `APP_VERSION = "1.6.0"` + `CACHE = "turnario-pg-v1.6.0"`.
- **Come verificato**: `sh test/run.sh` → `TUTTE LE SUITE PASSATE`, con test su
  menu/legenda nuove causali, conteggi invariati con causale 1, e stampa
  (12 mesi → 12 fogli; 2 mesi → 2 fogli; una sola window.print).
- Nota per il committente: i dati dell'app (causali, cambi RP, eccezioni) restano
  nel browser del PC e NON vengono toccati dagli aggiornamenti della PWA; a ogni
  cambio versione l'archivio precedente viene archiviato in una copia interna.
  L'unico rischio e' la cache del browser cancellata: da qui il backup JSON
  (promemoria mensual + popup primi 7 giorni).

## Verbale di release 1.5.0 (merged in PR #4)

- **Causale M (malattia)** aggiunta a `CAUSALI` (colore #c62828) e in legenda:
  conta come assenza (come L/Mis), non in sede. Menu cella e causale-su-periodo
  la includono automaticamente.
- **Versione**: `APP_VERSION = "1.5.0"` + `CACHE = "turnario-pg-v1.5.0"`.
- **Come verificato**: `sh test/run.sh` → `TUTTE LE SUITE PASSATE`, con i
  controlli statici su M in CAUSALI/legenda e il menu cella con L/Mis/M/R.

## Verbale di release 1.4.0 (merged in PR #3)

- **Password in ingresso** (richiesta dal committente): `js/lock.js` (chiave
  `turnario-pg-lock`, hash SHA-256, mai password in chiaro), schermata `#blocco`
  all'avvio, pulsante "Cambia password di accesso". Regola di Mestre rispettata:
  un cambio rifiutato non lascia mai il dispositivo senza password. Nota onesta
  (in lock.js): lucchetto di cortesia lato browser, non cifratura dei dati.
- **Popup esportazione nei primi 7 giorni del mese**: all'accesso, se il giorno
  del mese e' ≤ 7, appare un popup (chiudibile) che ricorda di esportare Excel +
  copia di sicurezza JSON; la scritta rossa in landing resta (una volta al mese).
- **Versione**: `APP_VERSION = "1.4.0"` + `CACHE = "turnario-pg-v1.4.0"`.
- **Come verificato**: `sh test/run.sh` → `TUTTE LE SUITE PASSATE`, incluse
  reg-lock (imposta/verifica/cambia, mai senza lucchetto) e i test del popup con
  data finta (giorno 3 → popup, giorno 15 → no).

## Verbale di release 1.3.0 (merged in PR #1)

- **Nota cella allo hover**: ogni azione su una cella (causale messa / tolta)
  viene registrata con data e ora nello storico della cella (`log` in
  `state.causali`, max 50 voci); passando col mouse su una cella e fermandosi
  ~0,5 s appare una finestra note con giorno/turno e il riepilogo delle azioni
  (es. "29/11/2026 23:40 — messa L — Licenza", "… — tolto (cella vuota)").
  Togliere una causale non cancella la voce: resta con `c=""` e il suo log.
- **Versione**: `APP_VERSION = "1.3.0"` + `CACHE = "turnario-pg-v1.3.0"`.
- **Come verificato**: `sh test/run.sh` → `TUTTE LE SUITE PASSATE` (125 PASS,
  exit 0), inclusi i nuovi controlli sulla nota hover (messa + tolta con
  data/ora, sparisce all'uscita del mouse).

## Verbale di release 1.2.0 (in PR #1)

- **Cosa**: (a) **avviso di inizio mese**: alla prima apertura di ogni mese la
  home mostra un avviso che ricorda di esportare Excel (Presenze) e copia di
  sicurezza JSON (marcato visto in `settings.avvisoMese`, un avviso per mese);
  (b) **nomi reali nel seed**: i 7 nominativi del distaccamento (solo nome e
  cognome) sono ora in `js/seed-data.js` — autorizzato esplicitamente dal
  committente; nel repo non entra nessun altro dato personale.
- **Versione**: `APP_VERSION = "1.2.0"` + `CACHE = "turnario-pg-v1.2.0"`.
- **Come verificato**: `sh test/run.sh` → `TUTTE LE SUITE PASSATE` (121 PASS,
  exit 0), inclusi i nuovi controlli su aviso mese (visibile al cambio mese,
  nascosto se visto, cita Excel+JSON) e seed reale a 7 nominativi.

## Verbale di release 1.1.0 (in PR #1)

- **Cosa**: decisioni del committente applicate — causale **Mis** (missione)
  riaggiunta a `CAUSALI` + legenda; **soglia allarme autisti = 2**
  (`SOGLIA_AUTISTI_MIN = 2`, rosso sotto 2 + banner); **personale di rinforzo
  nella pagina Presenze** (pulsante in basso "Aggiungi personale di rinforzo" →
  scheda cognome/nome/RP → riga sotto il personale di sede con divisione spessa;
  pulsante "Elimina personale di rinforzo"; i rinforzi contano in PERSONALE IN
  TURNO e nell'export Excel, non in AUTISTI). La spunta "Solo personale in
  servizio oggi" della landing era già presente e resta verificata dai test.
  I nomi reali del personale restano FUORI dal repo (pubblico): seed fittizio,
  elenco reale importato solo nel browser del PC via backup JSON.
- **Versione**: `APP_VERSION = "1.1.0"` + `CACHE = "turnario-pg-v1.1.0"` (coppia
  verificata dal collaudo statico).
- **Come verificato**: `sh test/run.sh` → `TUTTE LE SUITE PASSATE` (117 PASS,
  exit 0), incluidos i nuovi controlli su soglia 2 (rosso sotto 2, non rosso a
  4), banner "sotto 2", menu con Mis e senza SO, ajout/elimina rinforzo.

## Verbale di release 1.0.0 (ossatura iniziale)

- **Cosa**: prima ossatura della PWA Portogruaro, derivata da Mestre v1.5.1 con
  i tagli decisi dal committente: niente `js/sync.js` (mai copiato), niente
  pagina Sala Operativa (pagina, lenzuolo `#lenzuolo-so`, rinforzi esterni
  `soRinforzi`, foglio Excel SO, voci di menu, causale SO, spec `SO115`),
  niente password/lock (un solo PC). Righe di conteggio a fondo lenzuolo ridotte
  a **PERSONALE IN TURNO** e **AUTISTI 3°/4° IN SEDE**; colonne TOT per persona
  L / L estive / R tenute. Motore `js/engine.js` IDENTICO a Mestre (copiato
  byte-per-byte). Seed fittizio (nomi inventati). Backup JSON con promemoria
  periodico + guard "backup vuoto non sovrascrive un archivio pieno".
- **Perché**: consegna in `ISTRUZIONI-PORTOGRUARO.md` (punto 8, voce 3).
- **Come verificato**: `sh test/run.sh` → `TUTTE LE SUITE PASSATE` (exit 0):
  reg-statico (coppia APP_VERSION/CACHE `turnario-pg-v1.0.0`, selettori CSS
  `#lenzuolo`/`#lenzuolo-so` accoppiati, id JS↔HTML, tagli SO/sync, seed
  fittizio), reg-motore (baseline 183/182 turni), reg-conteggi-soglie (soglia
  null → nessun rosso/banner; soglia 5 → rosso + banner unico/databile/
  chiudibile), reg-cancellazione (reversibile + recupero + omonimi),
  reg-export-excel (solo foglio Presenze, backup JSON, guard import),
  reg-oggi (data locale Europe/Rome alle 00:30). CI: job `collaudi` su ogni
  PR/push su main.

## Decisioni del committente raccolte in questa sessione

- **Personale**: Portogruaro ha pochi operatori (indicativamente **7**): il seed
  fittizio e' ridotto a 7 nominativi. **Chi esce dal turno non si cancella**: si
  mette la data di uscita (campo `Al` in Modifica) e resta in archivio come
  "non più in servizio". La cancellazione resta disponibile ma reversibile e
  NON e' la procedura standard (lo dice anche la finestra "Cancella personale").
- Conseguenza: con ~7 persone la soglia dell'allarme **AUTISTI 3°/4° in sede**
  va ricalibrata (a Mestre era "<5 rosso", qui sarebbe quasi sempre rosso).
- **Causale Mis (Missione): SÌ** — riaggiunta in `CAUSALI` (legenda e menu lenzuolo).
- **Allarme autisti: rosso quando presenti minori di 2** — `SOGLIA_AUTISTI_MIN = 2`.
- **Personale di rinforzo nella pagina Presenze**: pulsante in basso "Aggiungi
  personale di rinforzo" → scheda con cognome/nome/RP → riga aggiunta sotto il
  personale di sede (divisione spessa, prefisso ▸); pulsante "Elimina personale
  di rinforzo" per rimuoverli. I rinforzi contano in PERSONALE IN TURNO, non in
  AUTISTI (non hanno grado autista); export Excel in coda con riga divisoria.
  Vivono in `state.rinforzi` (id `ext-...`), non in anagrafica.
- **Spunta landing**: la pagina principale ha già "Solo personale in servizio
  oggi" (`#solo-attivi-home`, spuntata di default) — verificata dai collaudi.
- **Nomi reali nel repo**: il committente ha autorizzato nome e cognome in
  `js/seed-data.js` (repo pubblico, ma solo anagrafica di base). NIENTE altro
  dato personale nel repo. **Avviso mensile**: a ogni inizio mese l'app ricorda
  di esportare Excel + JSON (protezione contro cache cancellata / PC cambiato:
  senza backup esportato si riparte dal seed).
- **Backup**: i dati vivono solo nel localStorage del browser del PC; l'unico
  modo per non perdere nulla e' la copia di sicurezza JSON su disco/rete.

## Punti APERTI da chiedere al committente (placeholder in `js/config.js`)

1. **ANCORA** di calibrazione (data → fase/slot). Provvisoria: `2026-09-01 = D A3`
   (quella di Mestre, da riverificare contro il lenzuolo Excel di Portogruaro).
2. **Anno di default**: provisorio `2027`.
3. ~~Elenco CAUSALI~~ **deciso: L, Mis, R, RP**.
4. ~~SOGLIA_AUTISTI_MIN~~ **decisa: 2** (rosso sotto 2, banner con data e motivo).
5. **Elenco PERSONALE reale**: entra solo nel browser del PC del turno (mai nel
   repo); il seed resta fittizio.
6. **Colonne L / L estive / R** per persona: tenute (prima ipotesi, costo zero).
7. **N del promemoria backup**: `BACKUP_PROMEMORIA_SETTIMANE = 4` da confermare.

## Architettura e convenzioni (ereditate da Mestre, non negoziabili)

- PWA statica pura: HTML/CSS/vanilla JS (moduli ES), nessuna libreria, nessuno
  strumento di build nel repo (i bundle dei test vivono solo in /tmp).
- File: `js/config.js`, `js/engine.js`, `js/store.js` (localStorage, chiave
  `turnario-pg-v1`), `js/ui.js`, `js/main.js`, `js/seed-data.js`, `sw.js`,
  `index.html`, `css/style.css`, `manifest.webmanifest`.
- `APP_VERSION` e `CACHE` del service worker si incrementano INSIEME
  (`turnario-pg-v<versione>`); il collaudo statico verifica la coppia.
- Mai sostituzioni in blocco dei selettori CSS del lenzuolo: ogni selettore
  `#lenzuolo` resta accoppiato a `#lenzuolo-so` anche senza la pagina SO
  (incidente "pagina rossa" di Mestre v0.15).
- Dati personali mai nel repository (pubblico): seed fittizio, dati veri solo
  nel browser.
- Regola d'oro dei collaudi: ogni fix nasce col suo test che prima fallisce;
  `sh test/run.sh` deve dare `TUTTE LE SUITE PASSATE`.
- Coercizione sicura dei campi assenti: mai `(campo + "" || "")` (produce la
  stringa "undefined").
- Non reintrodurre mai unioni/fusioni di archivi (niente lapidi di
  cancellazione: senza sync non servono).
- I timer vanno azzerati nelle finally (no loading-freeze).

## Regole di rilascio e protezione della repo

- Ruleset su `main` (target branch, enforcement **active**, verificato via API,
  non a occhio): require PR (0 approvazioni) + required status checks con il job
  `collaudi` del workflow "Collaudi automatici" + block force push
  (non_fast_forward) + restrict deletions.
- Flusso: branch `vibe/<slug>` → PR → CI verde → merge dal web (i merge via
  CLI/API sono bloccati dall'account GitHub) → pull di main, cancellazione del
  ramo, aggiornamento di questo documento.
- Mai push diretti su main, mai forzature.
- Sito pubblicato: GitHub Pages da `main`, root del repository:
  **https://lucianosbrau.github.io/Turnario-Portogruaro-TA/** (verificato via API:
  `status = "built"`, source `main` `/`).

## Stato della consegna (sessione ossatura v1.0.0)

- **Bootstrap di main ESEGUITO** (opzione 1, una tantum su repo vuoto), poi
  **PR #1 MERGED** (merge commit `de2cbb6`, 2026-11-30): v1.0.0 → v1.3.0 su main.
  Rami task cancellati dopo il merge.
- **Sito pubblicato**: GitHub Pages attiva, URL
  https://lucianosbrau.github.io/Turnario-Portogruaro-TA/ (API: status "built").
  CI su main dopo il merge: "Collaudi automatici" success + "pages build and
  deployment" success (2026-11-30).
- Collaudi locali: `sh test/run.sh` → `TUTTE LE SUITE PASSATE` (125 PASS, exit 0),
  TZ=Europe/Rome.
- Da fare lato committente (le mutazioni API non sono permesse in questa sessione):
  0. **Default branch**: il repo ha ancora come default il vecchio ramo
     `vibe/ossatura-portogruaro-64970b` (impostato automaticamente a repo vuoto):
     va cambiato su `main` da Settings → General → Default branch, poi si può
     cancellare il ramo vecchio.
  1. **Ruleset su main**, poi verifica via API che `enforcement = "active"` e
     `required_status_checks` non sia vuoto (non fidarsi dell'occhio):
     ```
     gh api -X POST repos/lucianosbrau/Turnario-Portogruaro-TA/rulesets --input - <<'JSON'
     {"name":"main","target":"branch","enforcement":"active",
      "conditions":{"ref_name":"refs/heads/main"},
      "rules":[
        {"type":"deletion"},
        {"type":"non_fast_forward"},
        {"type":"pull_request","parameters":{"required_approving_review_count":0}},
        {"type":"required_status_checks","parameters":{
          "required_status_checks":[{"context":"collaudi"},{"context":"Collaudi automatici / collaudi"}],
          "strict_required_status_checks_policy":false}}]}
     JSON
     gh api repos/lucianosbrau/Turnario-Portogruaro-TA/rulesets --jq '.[] | {name, enforcement}'
     ```
  2. **GitHub Pages** da `main`, root:
     ```
     gh api -X POST repos/lucianosbrau/Turnario-Portogruaro-TA/pages \
       -f source='{"branch":"main","path":"/"}'
     gh api repos/lucianosbrau/Turnario-Portogruaro-TA/pages --jq '.html_url'
     ```
     poi verifica aprendo l'URL dal PC del turno.
