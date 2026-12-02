// Collaudi statici: leggono il codice e verificano cio' che un DOM simulato
// non puo' vedere. La regola dei selettori accoppiati #lenzuolo/#lenzuolo-so
// nasce dall'incidente "pagina rossa" di Mestre (v0.15): anche senza la
// pagina Sala Operativa ogni selettore del lenzuolo deve restare presente.
const fs = require('fs');
const path = require('path');
const REPO = process.env.TURNARIO_REPO || path.resolve(__dirname, "..");

let failures = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failures++; };

const css = fs.readFileSync(REPO + "/css/style.css", 'utf8');
const config = fs.readFileSync(REPO + "/js/config.js", 'utf8');
const sw = fs.readFileSync(REPO + "/sw.js", 'utf8');
const ui = fs.readFileSync(REPO + "/js/ui.js", 'utf8');
const store = fs.readFileSync(REPO + "/js/store.js", 'utf8');
const html = fs.readFileSync(REPO + "/index.html", 'utf8');
const main = fs.readFileSync(REPO + "/js/main.js", 'utf8');
const lock = fs.readFileSync(REPO + "/js/lock.js", 'utf8');
const seed = fs.readFileSync(REPO + "/js/seed-data.js", 'utf8');

// (1) SELETTORI LENZUOLO a coppie complete: ogni regola #lenzuolo deve avere
// anche #lenzuolo-so nella stessa riga (mai sostituzioni in blocco)
const nLen = (css.match(/#lenzuolo[\s,:.#[]/g) || []).length;
const nSo = (css.match(/#lenzuolo-so[\s,:.#[]/g) || []).length;
ok(nSo > 0, "(1a) esistono regole CSS per #lenzuolo-so (" + nSo + ")");
ok(nLen > 0, "(1b) esistono regole CSS per #lenzuolo (" + nLen + ")");
let righeSbagliate = 0;
for (const riga of css.split("\n")) {
  if (!riga.includes("#lenzuolo")) continue;
  if (/#lenzuolo[^-]/.test(riga) && /#lenzuolo\b(?!-so)/.test(riga) && !riga.includes("#lenzuolo-so")) {
    righeSbagliate++;
  }
}
ok(righeSbagliate === 0, "(1c) nessuna regola del lenzuolo senza la coppia -so (0 rotte su " + nLen + ")");

// (2) coerenza APP_VERSION (config.js) con CACHE (sw.js): stessa versione, prefisso turnario-pg-v
const vApp = (config.match(/APP_VERSION\s*=\s*"([^"]+)"/) || [])[1];
const vCache = (sw.match(/CACHE\s*=\s*"([^"]+)"/) || [])[1];
ok(!!vApp && !!vCache, "(2) versione letta: app " + vApp + ", cache " + vCache);
ok(vApp && vCache && vCache === "turnario-pg-v" + vApp, "(2b) CACHE = turnario-pg-v + APP_VERSION (convenzione di rilascio)");

// (3) ogni id usato da ui.js ($("#id")) esiste in index.html
const ids = new Set();
for (const m of ui.matchAll(/\$\("#([A-Za-z0-9-]+)"\)/g)) ids.add(m[1]);
const esistenti = (x) => html.includes(`id="${x}"`) || ui.includes(`id="${x}"`) || ui.includes(`= "${x}"`);
const mancanti = [...ids].filter(id => !esistenti(id));
ok(mancanti.length === 0, "(3) tutti gli id usati dal JS esistono nell'HTML" + (mancanti.length ? " — MANCANTI: " + mancanti.join(", ") : " (" + ids.size + " verificati)"));

// (4) tagli Portogruaro: niente Sala Operativa, niente sync, niente password
ok(!fs.existsSync(REPO + "/js/sync.js"), "(4a) js/sync.js NON esiste nel repository");
ok(fs.existsSync(REPO + "/js/lock.js") && lock.includes('"turnario-pg-lock"'), "(4b) js/lock.js esiste con chiave turnario-pg-lock (password in ingresso richiesta dal committente)");
ok(main.includes("./lock.js") && html.includes('id="blocco"'), "(4b2) main.js usa lock.js e l'HTML ha la schermata #blocco");
ok(!/SUPABASE/.test(config), "(4c) nessuna credenziale Supabase in config.js");
ok(!/sync\.js/.test(ui) && !/sync\.js/.test(store) && !/sync\.js/.test(main), "(4d) nessun import di sync.js dai moduli");
ok(!html.includes('id="pagina-so"') && !html.includes('id="btn-so"') && !html.includes('id="lenzuolo-so"'), "(4e) nessuna pagina/pulsante/tabella Sala Operativa nell'HTML");
ok(!html.includes('id="badge-sync"') && !html.includes('id="pannello-sync"'), "(4f) niente badge/pannello sync nell'HTML");
const causaliBlock = (config.match(/CAUSALI\s*=\s*\{([\s\S]*?)\};/) || [])[1] || "";
ok(!/\bSO\s*:/.test(causaliBlock), "(4g) nessuna causale SO in CAUSALI");
ok(!config.includes('"SO115"'), "(4h) SO115 rimossa dagli SPEC_FIELDS");
ok(store.includes('"turnario-pg-v1"'), "(4i) chiave localStorage turnario-pg-v1 in store.js");
ok(ui.includes("SOGLIA_AUTISTI_MIN"), "(4j) la riga AUTISTI usa la soglia di config.js");
ok(/SOGLIA_AUTISTI_MIN\s*=\s*2/.test(config), "(4k) SOGLIA_AUTISTI_MIN = 2 (deciso col committente)");
ok(/\bMis\s*:/.test(causaliBlock), "(4l) causale Mis (missione) presente in CAUSALI");
ok(/\bM\s*:/.test(causaliBlock), "(4l2) causale M (malattia) presente in CAUSALI");
for (const c of ['"1"', '"2"', "A1", "A2"]) {
  ok(causaliBlock.includes(c + ":"), "(4l3) causale neutra " + c + " in CAUSALI");
}
ok(/CAUSALI_NEUTRE\s*=\s*\[.*"1".*"2".*"A1".*"A2".*\]/.test(config), "(4l4) CAUSALI_NEUTRE = [1, 2, A1, A2] (fuori dai conteggi)");
ok(ui.includes("CAUSALI_NEUTRE"), "(4l5) ui.js usa CAUSALI_NEUTRE nei conteggi");
ok(/\bRM\s*:/.test(causaliBlock), "(4l6) causale RM (rinforzo Mestre) in CAUSALI");
ok(html.includes('class="lg c-RM"'), "(4m2) legenda RM nella pagina Presenze");
ok(ui.includes('"RM"') && ui.includes("extIds.has(p.id)"), "(4n) ui.js: il rinforzo esterno conta SOLO con causale RM");
ok(html.includes('class="lg c-Mis"') && html.includes('class="lg c-M"') && html.includes('class="lg c-1"') && html.includes('class="lg c-A2"'), "(4m) legenda con tutte le causali nella pagina Presenze");

// (5) menu causali di Presenze: solo le causali di CAUSALI meno RP (niente SO)
const menu = /function menuCausale[\s\S]*?\nfunction /.exec(ui) || ["", ""];
const corpoMenu = menu[0] || ui;
ok(corpoMenu.includes('c !== "RP"'), "(5) menu Presenze: RP esclusa dalle opzioni");
ok(!corpoMenu.includes('"SO"'), "(5b) menu Presenze: nessuna opzione SO");

// (6) colore L acceso con bordo nero (decisione utente)
ok(/v-L\s*\{[^}]*background:\s*#3fd14f[^}]*border:\s*2px solid #101010/.test(css.replace(/\n/g, " ")),
   "(6) CSS celle L: verde #3fd14f con bordo nero 2px");

// (7) gli script moduli esistono realmente e vengono caricati dall'HTML
for (const m of html.matchAll(/src="(js\/[a-z-]+\.js)"/g)) {
  ok(fs.existsSync(REPO + "/" + m[1]), "(7) esiste " + m[1]);
}

// (8) seed fittizio: niente dati reali del personale di Mestre nel repository
const nomiVietati = ["PUPPA", "ZANIN", "SCALDELAI", "CAMPEDEL", "CERVELLATI", "GRANDELIS", "MUSIU", "CASAPINTA", "SEMENZATO", "FAVARO", "COLLESEI", "MION", "DE GENNARO", "MURATORE", "POLETTO", "PAOLONE", "CARROZZA", "CATARCI", "SANTANTONIO", "DE BARI", "BERARDI", "SIBILIA", "CAPUANO", "DE BELLIS", "STANTE", "BRANDOLI", "NIERO", "RIGHETTO"];
const trovati = nomiVietati.filter(n => seed.includes(n) || html.includes(n) || ui.includes(n) || store.includes(n));
// nomi reali di Portogruaro autorizzati dal committente (solo nome e cognome)
const nSeed = (seed.match(/"cognome"/g) || []).length;
ok(nSeed === 7 && seed.includes("Celegato") && seed.includes("Cavallo"), "(8a) seed con i 7 nominativi reali del distaccamento (autorizzato dal committente)");
ok(trovati.length === 0, "(8b) nessun cognome di Mestre nel codice" + (trovati.length ? " — TROVATI: " + trovati.join(", ") : ""));

// (9) titolo e nome app Portogruaro
ok(html.includes("Portogruaro"), "(9) il titolo HTML e' Turnario TA — Portogruaro");

console.log(failures ? '\nFAILED: ' + failures : '\nALL OK');
process.exit(failures ? 1 : 0);
