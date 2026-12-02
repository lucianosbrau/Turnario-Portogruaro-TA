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

const MESI_TEST = ["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno","Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"];
const _n = new Date();
const MESE_CORRENTE = `${_n.getFullYear()}-${String(_n.getMonth() + 1).padStart(2, "0")}`;
const _p = new Date(_n.getFullYear(), _n.getMonth() - 1, 1);
const MESE_PRECEDENTE = `${_p.getFullYear()}-${String(_p.getMonth() + 1).padStart(2, "0")}`;

// cattura il download
let blobCatturato = null;
window.URL.createObjectURL = (b) => { blobCatturato = b; return 'blob:finto'; };
window.HTMLAnchorElement.prototype.click = function () { /* niente navigazione */ };

const persona = (id, c) => ({ id, cognome: c, nome: 'X', grado: 'CS', rp: 'A1', capoTurno: 'No', dal: null, al: null, autista: '3°', spec: {} });
window.localStorage.setItem('turnario-pg-v1', JSON.stringify({
  personale: [persona('p1', 'ROSSI'), persona('p2', 'VERDI')],
  causali: { 2027: [{ p: 'p1', d: '2027-06-01', c: 'L' }] },
  rpStorico: [], exceptions: [], rinforzi: [], settings: { anno: 2027, avvisoMese: MESE_CORRENTE },
}));
window.eval(fs.readFileSync(process.env.APP_BUNDLE || '/tmp/turnario-pg-app-bundle.js', 'utf8'));
const doc = window.document;
// sblocco con la password di collaudo (primo avvio: la imposta)
doc.querySelector("#blocco-pass").value = "test1234";
doc.querySelector("#blocco-pass2").value = "test1234";
doc.querySelector("#blocco-ok").click();

// avvia l'app con una data finta (per collaudare il popup dei primi 7 giorni)
async function avviaConData(bundle, anno, mese, giorno) {
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
  const w = dom.window;
  const RD = w.Date;
  class DataFinta extends RD {
    constructor(...args) { if (args.length === 0) super(anno, mese - 1, giorno, 10, 0); else super(...args); }
    static now() { return new RD(anno, mese - 1, giorno, 10, 0).getTime(); }
  }
  w.Date = DataFinta;
  w.HTMLElement.prototype.scrollIntoView = () => {};
  w.alert = () => {}; w.confirm = () => true; w.prompt = () => null;
  w.localStorage.setItem('turnario-pg-v1', JSON.stringify({
    personale: [persona('p1', 'ROSSI')], causali: {}, rpStorico: [], exceptions: [], rinforzi: [],
    settings: { anno: 2027, avvisoMese: '2026-11' },
  }));
  w.eval(fs.readFileSync(bundle, 'utf8'));
  const d = w.document;
  d.querySelector("#blocco-pass").value = "test1234";
  d.querySelector("#blocco-pass2").value = "test1234";
  d.querySelector("#blocco-ok").click();
  await new Promise(r => setTimeout(r, 400));
  return w;
}

(async () => {
  await new Promise(r => setTimeout(r, 400));

  // 0) aviso inizio mese: nascosto se il mese corrente e' gia' stato visto
  ok(doc.querySelector("#avviso-mese").hasAttribute("hidden"), "(0) aviso mese nascosto se il mese e' gia' stato visto");

  // 0b) prima apertura di un mese nuovo: aviso di esportazione (Excel + JSON) visibile
  {
    const dom2 = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
    const w2 = dom2.window;
    w2.HTMLElement.prototype.scrollIntoView = () => {};
    w2.alert = () => {}; w2.confirm = () => true; w2.prompt = () => null;
    w2.localStorage.setItem('turnario-pg-v1', JSON.stringify({
      personale: [persona('p1', 'ROSSI')], causali: {}, rpStorico: [], exceptions: [], rinforzi: [],
      settings: { anno: 2027, avvisoMese: MESE_PRECEDENTE },
    }));
    w2.eval(fs.readFileSync(process.env.APP_BUNDLE || '/tmp/turnario-pg-app-bundle.js', 'utf8'));
    await new Promise(r => setTimeout(r, 200));
    const el = w2.document.querySelector("#avviso-mese");
    const nomeMese = MESI_TEST[_n.getMonth()] + " " + _n.getFullYear();
    ok(el && !el.hasAttribute("hidden") && el.textContent.includes(nomeMese), "(0b) primo avvio del mese: aviso esportazione Excel+JSON visibile (" + nomeMese + ")");
    ok(el && el.textContent.includes("Excel") && el.textContent.includes("JSON"), "(0b2) l'aviso cita sia Excel sia JSON");
    const st2 = JSON.parse(w2.localStorage.getItem('turnario-pg-v1'));
    ok(st2.settings.avvisoMese === MESE_CORRENTE, "(0c) mese marcato come visto (un solo aviso per mese)");
  }

  // 0d) giorno 3 del mese: popup esportazione (Excel + JSON) all'accesso, chiudibile
  {
    const w = await avviaConData(process.env.APP_BUNDLE || '/tmp/turnario-pg-app-bundle.js', 2026, 11, 3);
    const m = w.document.querySelector("#modale");
    const txt = w.document.querySelector("#form-persona").textContent;
    ok(m && m.style.display === "flex" && txt.includes("copia di sicurezza JSON") && txt.includes("Excel"), "(0d) primi 7 giorni del mese: popup esportazione Excel+JSON all'accesso");
    ok(txt.includes("giorno 3 di 7"), "(0d2) il popup indica il giorno (3 di 7)");
    w.document.querySelector("#popup-mese-ok").click();
    ok(m.style.display === "none", "(0d3) popup chiudibile");
  }
  // 0e) giorno 15: nessun popup all'accesso
  {
    const w = await avviaConData(process.env.APP_BUNDLE || '/tmp/turnario-pg-app-bundle.js', 2026, 11, 15);
    ok(w.document.querySelector("#modale").style.display !== "flex", "(0e) oltre il 7° giorno: nessun popup all'accesso");
  }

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

  // 2h) selezione dei mesi anche nell'export Excel (come nella stampa)
  doc.querySelector("#btn-export").click();
  await new Promise(r => setTimeout(r, 50));
  const expMesi = [...doc.querySelectorAll(".exp-mese")];
  ok(expMesi.length === 12, "(2h) finestra export con i 12 mesi da spuntare");
  expMesi.forEach(c => c.checked = false);
  doc.querySelector('.exp-mese[value="03"]').checked = true;
  doc.querySelector("#exp-ok").click();
  await new Promise(r => setTimeout(r, 400));
  const testoMarzo = await blobCatturato.text();
  ok(testoMarzo.includes("2027-03") && !testoMarzo.includes("2027-01") && !testoMarzo.includes("2027-06"), "(2i) export solo Marzo: c'è 2027-03, non 2027-01 né 2027-06");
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

  // 5) stampa mensile A4: finestra con 12 mesi, un foglio A4 per ogni mese selezionato
  let printCalls = 0;
  window.print = () => { printCalls++; };
  doc.querySelector("#btn-stampa").click();
  await new Promise(r => setTimeout(r, 50));
  const checkboxes = [...doc.querySelectorAll(".stampa-mese")];
  ok(checkboxes.length === 12, "(5) finestra stampa con i 12 mesi");
  checkboxes.forEach(c => c.checked = true);
  doc.querySelector("#stampa-ok").click();
  await new Promise(r => setTimeout(r, 100));
  let fogli = [...doc.querySelectorAll("#area-stampa .foglio-stampa")];
  ok(fogli.length === 12 && printCalls === 1, "(5b) 12 mesi selezionati -> 12 fogli A4, una sola stampa");
  ok(fogli[0].textContent.includes("Gennaio 2027") && fogli[0].textContent.includes("ROSSI"), "(5c) foglio con intestazione mese/anno e nominativi");
  ok(fogli[0].querySelectorAll("thead th").length >= 4 + 10, "(5d) colonne Persona/Grado/Aut/RP + giorni del mese + riepilogo L/L estive/R");
  doc.querySelector("#btn-stampa").click();
  await new Promise(r => setTimeout(r, 50));
  [...doc.querySelectorAll(".stampa-mese")].forEach(c => c.checked = false);
  doc.querySelector('.stampa-mese[value="01"]').checked = true;
  doc.querySelector('.stampa-mese[value="03"]').checked = true;
  doc.querySelector("#stampa-ok").click();
  await new Promise(r => setTimeout(r, 100));
  fogli = [...doc.querySelectorAll("#area-stampa .foglio-stampa")];
  ok(fogli.length === 2 && fogli[0].textContent.includes("Gennaio 2027") && fogli[1].textContent.includes("Marzo 2027"), "(5e) 2 mesi selezionati -> 2 fogli (Gennaio, Marzo)");

  // 5f) stampa con riempimento celle (causale) e righe di conteggio come nel lenzuolo
  doc.querySelector("#btn-stampa").click();
  await new Promise(r => setTimeout(r, 50));
  [...doc.querySelectorAll(".stampa-mese")].forEach(c => c.checked = false);
  doc.querySelector('.stampa-mese[value="06"]').checked = true;
  doc.querySelector("#stampa-ok").click();
  await new Promise(r => setTimeout(r, 100));
  fogli = [...doc.querySelectorAll("#area-stampa .foglio-stampa")];
  ok(fogli.length === 1 && fogli[0].textContent.includes("Giugno 2027"), "(5f) stampa solo Giugno -> 1 foglio");
  ok(!!fogli[0].querySelector("td.v-L"), "(5g) cella con causale L riempita (classe v-L) come nel lenzuolo");
  ok(fogli[0].textContent.includes("PERSONALE IN TURNO") && fogli[0].textContent.includes("AUTISTI 3°/4° IN SEDE"), "(5h) righe di conteggio in basso come nel lenzuolo");
  ok(!!fogli[0].querySelector("tr.conteggio"), "(5i) righe di conteggio con classe conteggio");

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
