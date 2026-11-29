# CONTINUITÀ — Turnario TA Portogruaro

Documento operativo per chiunque riprenda lo sviluppo dell'app. Contiene le
decisioni prese, i punti aperti col committente, l'architettura e le convenzioni
di rilascio. Aggiornarlo a ogni modifica importante.

Ultima versione pubblicata: **1.0.0**.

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
  va ricalibrata (a Mestre era "<5 rosso", qui sarebbe quasi sempre rosso):
  resta `SOGLIA_AUTISTI_MIN = null` finché il committente non decide il numero.

## Punti APERTI da chiedere al committente (placeholder in `js/config.js`)

1. **ANCORA** di calibrazione (data → fase/slot). Provvisoria: `2026-09-01 = D A3`
   (quella di Mestre, da riverificare contro il lenzuolo Excel di Portogruaro).
2. **Anno di default**: provisorio `2027`.
3. **Elenco CAUSALI**: ipotesi L, R, RP; **Mis da confermare** (riattivarla in
   `CAUSALI` quando decisa).
4. **SOGLIA_AUTISTI_MIN**: `null` = allarme disattivato; quando decisa, la riga
   AUTISTI 3°/4° diventa rossa sotto soglia e scatta il banner.
5. **Elenco PERSONALE reale**: entra solo nel browser del PC del turno (mai nel
   repo); il seed resta fittizio.
6. **Colonne L / L estive / R** per persona: tenute (prima ipotesi, costo zero).
7. **N del promemoria backup**: `BACKUP_PROMEMORIA_SETTIMANE = 4` da confermare.

## Architettura e convenzioni (ereditate da Mestre, non negoziabili)

- PWA statica pura: HTML/CSS/vanilla JS (moduli ES), nessuna libreria, nessuno
  strumento di build nel repo (i bundle dei test vivent solo in /tmp).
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
- Sito pubblicato: GitHub Pages da `main`, root del repository.

## Stato della consegna (sessione ossatura v1.0.0)

- Ramo pushato: `vibe/ossatura-portogruaro-64970b` (commit iniziale dell'ossatura).
  Il repo e' arrivato VUOTO: senza un branch `main` GitHub non permette di aprire
  PR (base mancante), quindi la PR verra' aperta quando `main` esiste.
- Collaudi: `sh test/run.sh` → `TUTTE LE SUITE PASSATE` (exit 0), TZ=Europe/Rome.
- Da fare lato committente (le mutazioni API non sono permesse in questa sessione):
  1. **Bootstrap di main** (repo vuoto) o merge della PR una volta aperto.
  2. **Ruleset su main**, verifica via API che `enforcement = "active"` e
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
  3. **GitHub Pages** da `main`, root:
     ```
     gh api -X POST repos/lucianosbrau/Turnario-Portogruaro-TA/pages \
       -f source='{"branch":"main","path":"/"}'
     gh api repos/lucianosbrau/Turnario-Portogruaro-TA/pages --jq '.html_url'
     ```
     poi verifica aprendo l'URL dal PC del turno.

## Stato della consegna (sessione ossatura v1.0.0)

- Ramo pushato: `vibe/ossatura-portogruaro-64970b` (commit iniziale dell'ossatura).
  Il repo e' arrivato VUOTO: senza un branch `main` GitHub non permette di aprire
  PR (base mancante), quindi la PR verra' aperta quando `main` esiste.
- Collaudi: `sh test/run.sh` → `TUTTE LE SUITE PASSATE` (exit 0), TZ=Europe/Rome.
- Da fare lato committente (le mutazioni API non sono permesse in questa sessione):
  1. **Bootstrap di main** (repo vuoto) o merge della PR una volta aperto.
  2. **Ruleset su main**, verifica via API che `enforcement = "active"` e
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
  3. **GitHub Pages** da `main`, root:
     ```
     gh api -X POST repos/lucianosbrau/Turnario-Portogruaro-TA/pages \
       -f source='{"branch":"main","path":"/"}'
     gh api repos/lucianosbrau/Turnario-Portogruaro-TA/pages --jq '.html_url'
     ```
     poi verifica aprendo l'URL dal PC del turno.
