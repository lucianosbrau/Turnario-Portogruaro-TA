// Conteggi in basso del lenzuolo e soglia autisti (colorazione + banner).
// Due scenari: (A) soglia a null (default, da definire col committente) ->
// nessun rosso e nessun banner; (B) soglia a 5 (bundle variante SOGLIA_BUNDLE)
// -> cella rossa sotto 5 e banner unico/databile/chiudibile dopo una causale.
const fs = require('fs');
const path = require('path');
const REPO = process.env.TURNARIO_REPO || path.resolve(__dirname, "..");
const { JSDOM } = require('jsdom');

let failures = [];
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failures.push(m); };

// 5 persone: 4 con RP A1 e una con RP A2, tutte autisti 3°; 2027-03-04 e' D A1
const persona = (id, rp) => ({ id, cognome: 'P' + id, nome: 'X', grado: 'CS', rp, capoTurno: 'No', dal: null, al: null, autista: '3°', spec: {} });
const stato = () => JSON.stringify({
  personale: [persona('q1','A1'), persona('q2','A1'), persona('q3','A1'), persona('q4','A1'), persona('q5','A2')],
  causali: { 2027: [{ p: 'q1', d: '2027-03-04', c: 'L' }] },
  rpStorico: [], exceptions: [], settings: { anno: 2027 },
});

function avvia(bundle) {
  const html = fs.readFileSync(REPO + "/index.html", 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
  const { window } = dom;
  window.HTMLElement.prototype.scrollIntoView = () => {};
  window.alert = () => {}; window.confirm = () => true; window.prompt = () => null;
  window.localStorage.setItem('turnario-pg-v1', stato());
  window.eval(fs.readFileSync(bundle, 'utf8'));
  return window;
}

function leggiRighe(doc) {
  const righe = [...doc.querySelectorAll("#lenzuolo tr")];
  const riga = (nome) => righe.find(r => r.textContent.includes(nome));
  const celleData = [...doc.querySelectorAll("#lenzuolo [data-cella]")].filter(c => c.dataset.cella.endsWith('|2027-03-04'));
  const idxCol = celleData.find(c => c.dataset.cella.startsWith('q1')) ? celleData.find(c => c.dataset.cella.startsWith('q1')).cellIndex : -1;
  const valoreInData = (nomeRiga) => {
    const r = riga(nomeRiga);
    if (!r || idxCol < 0) return null;
    const td = r.children[idxCol - 2];
    return td ? { txt: td.textContent.trim(), cls: td.className } : null;
  };
  return { righe, riga, idxCol, valoreInData };
}

(async () => {
  /* ---------- scenario A: SOGLIA_AUTISTI_MIN = null (bundle normale) ---------- */
  {
    const window = avvia(process.env.APP_BUNDLE || '/tmp/turnario-pg-app-bundle.js');
    const doc = window.document;
    await new Promise(r => setTimeout(r, 200));
    doc.querySelector("#btn-presenze").click();
    await new Promise(r => setTimeout(r, 200));
    const { riga, idxCol, valoreInData } = leggiRighe(doc);
    ok(idxCol >= 0, "(A0) trovata la colonna del turno 04/03/2027 (D A1)");

    // 04/03/2027 e' A1: q1 in L (assente), q2-q4 in RP, q5 (A2) in turno
    const pt = valoreInData("PERSONALE IN TURNO");
    ok(pt && Number(pt.txt) === 1, "(A1) PERSONALE IN TURNO 04/03 = 1 (solo q5), trovato " + (pt && pt.txt));
    const aut = valoreInData("AUTISTI 3°/4° IN SEDE");
    ok(aut && Number(aut.txt) === 1, "(A2) AUTISTI 3°/4° IN SEDE 04/03 = 1 (solo q5), trovato " + (aut && aut.txt));
    ok(aut && !aut.cls.includes("critico"), "(A3) con soglia null la cella AUTISTI NON e' rossa");
    ok(!doc.querySelector("#lenzuolo .num.critico"), "(A4) nessuna cella critica nel lenzuolo con soglia null");

    // le vecchie righe di conteggio di Mestre NON ci sono piu'
    for (const vietata of ["PERSONALE MESTRE", "ASSENZE TOTALI", "LICENZE", "IN RP", "CAPI", "SO115", "AS presenti", "AG presenti"]) {
      ok(!riga(vietata), "(A5) riga rimossa: " + vietata);
    }
    // restano le colonne TOT per persona L / L estive / R
    ok(!!doc.querySelector("#lenzuolo th.estive"), "(A6) colonne TOT L / L estive / R presenti");

    // banner: anche inserendo una causale, con soglia null non appare mai
    const cella = [...doc.querySelectorAll("#lenzuolo [data-cella]")].find(c => c.dataset.cella === 'q2|2027-03-04');
    cella.click();
    const bottoneL = [...doc.querySelectorAll(".menu-causale button")].find(b => b.dataset.c === 'L');
    ok(!!bottoneL, "(A7) menu causale con opzione L");
    ok(!([...doc.querySelectorAll(".menu-causale button")].some(b => b.dataset.c === 'SO')), "(A7b) menu causale SENZA opzione SO");
    if (bottoneL) bottoneL.click();
    await new Promise(r => setTimeout(r, 100));
    const banner = doc.querySelector("#avviso-criticita");
    ok(banner && banner.style.display === "none", "(A8) con soglia null il banner resta nascosto anche dopo una causale");
  }

  /* ---------- scenario B: SOGLIA_AUTISTI_MIN = 5 (bundle variante) ---------- */
  {
    const window = avvia(process.env.SOGLIA_BUNDLE || '/tmp/turnario-pg-app-bundle-soglia.js');
    const doc = window.document;
    await new Promise(r => setTimeout(r, 200));
    doc.querySelector("#btn-presenze").click();
    await new Promise(r => setTimeout(r, 200));
    const { idxCol, valoreInData } = leggiRighe(doc);
    ok(idxCol >= 0, "(B0) trovata la colonna del turno 04/03/2027");

    const aut = valoreInData("AUTISTI 3°/4° IN SEDE");
    ok(aut && Number(aut.txt) === 1, "(B1) AUTISTI 3°/4° IN SEDE 04/03 = 1, trovato " + (aut && aut.txt));
    ok(aut && aut.cls.includes("critico"), "(B2) 1 < 5: cella AUTISTI ROSSA (critico)");

    // prima dell'inserimento di una causale il banner NON appare (regola Mestre)
    let banner = doc.querySelector("#avviso-criticita");
    ok(banner && banner.style.display === "none", "(B3) banner nascosto prima di inserire una causale");

    // inserisco una causale su q2 in quel giorno: il banner appare, unico, con data e motivo
    const cella = [...doc.querySelectorAll("#lenzuolo [data-cella]")].find(c => c.dataset.cella === 'q2|2027-03-04');
    cella.click();
    const bottoneL = [...doc.querySelectorAll(".menu-causale button")].find(b => b.dataset.c === 'L');
    if (bottoneL) bottoneL.click();
    await new Promise(r => setTimeout(r, 100));
    banner = doc.querySelector("#avviso-criticita");
    ok(banner && banner.style.display === "flex", "(B4) banner criticita' visibile dopo l'inserimento della causale");
    ok(banner && banner.textContent.includes("autisti 3°/4° in sede sotto 5"), "(B4b) il banner indica il motivo (soglia autisti)");
    ok(banner && banner.textContent.includes("04/03/2027"), "(B4c) il banner indica la data");
    ok(doc.querySelectorAll("#avviso-criticita").length === 1, "(B4d) un solo banner (elenco unico)");

    // chiudibile con la X
    doc.querySelector("#avviso-chiudi").click();
    ok(banner.style.display === "none", "(B5) banner chiuso con la X");
  }

  console.log(failures.length ? "\nFAILED: " + failures.length : "\nALL OK");
  process.exit(failures.length ? 1 : 0);
})();
