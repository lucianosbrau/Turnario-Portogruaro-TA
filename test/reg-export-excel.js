// Esporta Excel (SpreadsheetML, solo foglio Presenze) e backup JSON:
// struttura del file generato + guard "backup vuoto non sovrascrive".
const fs = require('fs');
const path = require('path');
const REPO = process.env.TURNARIO_REPO || path.resolve(__dirname, "..");
const { JSDOM } = require('jsdom');
const html = fs.readFileSync(REPO + "/index.html", 'utf8');
const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
const { window } = dom;
window.HTMLElement.prototype.scrollIntoView = () => {};
window.alert = () => {}; window.confirm = () => true; window.prompt = () => null;
let failures = [];
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failures.push(m); };

// cattura il download
let blobCatturato = null;
window.URL.createObjectURL = (b) => { blobCatturato = b; return 'blob:finto'; };
window.HTMLAnchorElement.prototype.click = function () { /* niente navigazione */ };

const persona = (id, c) => ({ id, cognome: c, nome: 'X', grado: 'CS', rp: 'A1', capoTurno: 'No', dal: null, al: null, autista: '3°', spec: {} });
window.localStorage.setItem('turnario-pg-v1', JSON.stringify({
  personale: [persona('p1', 'ROSSI'), persona('p2', 'VERDI')],
  causali: { 2027: [{ p: 'p1', d: '2027-06-01', c: 'L' }] },
  rpStorico: [], exceptions: [], settings: { anno: 2027 },
}));
window.eval(fs.readFileSync(process.env.APP_BUNDLE || '/tmp/turnario-pg-app-bundle.js', 'utf8'));
const doc = window.document;

(async () => {
  await new Promise(r => setTimeout(r, 200));

  // 1) finestra di esportazione: niente foglio Sala Operativa
  doc.querySelector("#btn-export").click();
  ok(!!doc.querySelector("#exp-ok"), "(1) finestra export con Esporta Excel");
  ok(!!doc.querySelector("#exp-json"), "(1b) finestra export con Copia di sicurezza JSON");
  ok(!doc.querySelector("#exp-so"), "(1c) nessun foglio Sala Operativa nell'export");

  // 2) esporta Excel: XML valido, solo foglio Presenze, conteggi giusti
  doc.querySelector("#exp-ok").click();
  await new Promise(r => setTimeout(r, 200));
  ok(!!blobCatturato, "(2) file generato (Blob catturato)");
  const testo = await blobCatturato.text();
  ok(testo.startsWith('<?xml') && testo.includes('<Workbook'), "(2b) intestazione SpreadsheetML valida (apribile da Excel)");
  ok(testo.includes('ss:Name="Presenze"'), "(2c) foglio Presenze presente");
  ok(!testo.includes('Sala Operativa'), "(2d) nessun foglio Sala Operativa");
  ok(testo.includes('ROSSI') && testo.includes('VERDI'), "(2e) i nominativi ci sono");
  ok(/>L</.test(testo), "(2f) la causale L del 01/06 e' nel file");
  ok(testo.includes('PERSONALE IN TURNO'), "(2g) riga di conteggio PERSONALE IN TURNO esportata");
  ok(testo.includes('AUTISTI 3°/4° IN SEDE'), "(2h) riga di conteggio AUTISTI 3°/4° IN SEDE esportata");
  ok(!testo.includes('ASSENZE TOTALI') && !testo.includes('SO115'), "(2i) le vecchie righe di conteggio NON sono esportate");
  ok(testo.includes('L estive'), "(2j) colonne TOT L / L estive / R esportate");

  // 3) backup JSON: valido, completo; e promemoria registrato
  blobCatturato = null;
  doc.querySelector("#btn-export").click();
  doc.querySelector("#exp-json").click();
  await new Promise(r => setTimeout(r, 200));
  const json = JSON.parse(await blobCatturato.text());
  ok(Array.isArray(json.personale) && json.personale.length === 2, "(3) backup JSON valido con 2 persone");
  ok(JSON.stringify(json.causali[2027][0]).includes('L'), "(3b) le causali sono nel backup");
  ok(!!window.localStorage.getItem('turnario-pg-v1-ultimo-backup'), "(3c) il backup JSON registra la data (promemoria)");

  // 4) guard: un backup VUOTO non sovrascrive un archivio pieno (store ESM)
  const shim = {};
  globalThis.localStorage = {
    getItem: (k) => (k in shim ? shim[k] : null),
    setItem: (k, v) => { shim[k] = String(v); },
    removeItem: (k) => { delete shim[k]; },
  };
  const store = await import(process.env.STORE_BUNDLE || '/tmp/turnario-pg-store-bundle.mjs');
  store.getState();
  store.addPerson({ cognome: 'NUOVO', nome: 'X', grado: 'VF', rp: 'A1', spec: {} });
  let rifiutato = false;
  try { store.importJson(JSON.stringify({ personale: [], causali: {}, settings: { anno: 2027 } })); }
  catch (e) { rifiutato = /vuoto/i.test(e.message); }
  ok(rifiutato, "(4) import di un backup vuoto sopra un archivio pieno: RIFIUTATO");
  ok(store.getState().personale.length >= 1, "(4b) l'archivio resta intatto dopo il rifiuto");
  let accettato = false;
  try {
    store.importJson(JSON.stringify({ personale: [{ id: 'z1', cognome: 'Z', nome: 'Y', grado: 'VF', rp: 'A2', spec: {} }], causali: {}, settings: { anno: 2027 } }));
    accettato = store.getState().personale.some(p => p.id === 'z1');
  } catch {}
  ok(accettato, "(4c) import di un backup valido: accettato");

  console.log(failures.length ? "\nFAILED: " + failures.length : "\nALL OK");
  process.exit(failures.length ? 1 : 0);
})();
