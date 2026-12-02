// Conteggi in basso del lenzuolo, soglia autisti e banner criticita'.
// Scenario A (bundle reale, SOGLIA_AUTISTI_MIN = 2): cella rossa sotto 2,
// banner unico/databile/chiudibile dopo una causale; controllo su un giorno
// con 4 autisti (non rosso). Poi ajout/elimina personale di rinforzo.
// Scenario B (bundle variante SOGLIA_BUNDLE, soglia 5): stesso ramo con 5.
const fs = require('fs');
const path = require('path');
const REPO = process.env.TURNARIO_REPO || path.resolve(__dirname, "..");
const { JSDOM } = require('jsdom');

let failures = [];
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failures.push(m); };

// 5 persone: 4 con RP A1 e una con RP A2, tutte autisti 3°.
// 2027-03-04 e' D A1 (q1 in L, q2-q4 in RP, q5 in turno); 2027-07-14 e' D A2.
const persona = (id, rp) => ({ id, cognome: 'P' + id, nome: 'X', grado: 'CS', rp, capoTurno: 'No', dal: null, al: null, autista: '3°', spec: {} });
const stato = () => JSON.stringify({
  personale: [persona('q1','A1'), persona('q2','A1'), persona('q3','A1'), persona('q4','A1'), persona('q5','A2')],
  causali: { 2027: [{ p: 'q1', d: '2027-03-04', c: 'L' }] },
  rpStorico: [], exceptions: [], rinforzi: [], settings: { anno: 2027 },
});

function avvia(bundle) {
  const html = fs.readFileSync(REPO + "/index.html", 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
  const { window } = dom;
  window.HTMLElement.prototype.scrollIntoView = () => {};
  window.alert = () => {}; window.confirm = () => true; window.prompt = () => null;
  window.localStorage.setItem('turnario-pg-v1', stato());
  window.eval(fs.readFileSync(bundle, 'utf8'));
  // sblocco con la password di collaudo (primo avvio: la imposta)
  const d0 = window.document;
  d0.querySelector("#blocco-pass").value = "test1234";
  d0.querySelector("#blocco-pass2").value = "test1234";
  d0.querySelector("#blocco-ok").click();
  return window;
}

function leggiRighe(doc) {
  // rilegge il DOM dal vivo a ogni chiamata (il lenzuolo viene re-renderizzato)
  const riga = (nome) => [...doc.querySelectorAll("#lenzuolo tr")].find(r => r.textContent.includes(nome));
  const colData = (data) => {
    const c = [...doc.querySelectorAll("#lenzuolo [data-cella]")].find(x => x.dataset.cella === 'q1|' + data);
    return c ? c.cellIndex : -1;
  };
  const valoreInData = (nomeRiga, data) => {
    const r = riga(nomeRiga);
    const idx = colData(data);
    if (!r || idx < 0) return null;
    const td = r.children[idx - 2];
    return td ? { txt: td.textContent.trim(), cls: td.className } : null;
  };
  return { riga, colData, valoreInData };
}

(async () => {
  /* ---------- scenario A: SOGLIA_AUTISTI_MIN = 2 (bundle reale) ---------- */
  {
    const window = avvia(process.env.APP_BUNDLE || '/tmp/turnario-pg-app-bundle.js');
    const doc = window.document;
    await new Promise(r => setTimeout(r, 400));
    doc.querySelector("#btn-presenze").click();
    await new Promise(r => setTimeout(r, 200));
    const { riga, valoreInData } = leggiRighe(doc);

    // 04/03/2027 (D A1): q1 in L, q2-q4 in RP, q5 (A2) in turno
    const pt = valoreInData("PERSONALE IN TURNO", '2027-03-04');
    ok(pt && Number(pt.txt) === 1, "(A1) PERSONALE IN TURNO 04/03 = 1 (solo q5), trovato " + (pt && pt.txt));
    const aut = valoreInData("AUTISTI 3°/4° IN SEDE", '2027-03-04');
    ok(aut && Number(aut.txt) === 1, "(A2) AUTISTI 3°/4° IN SEDE 04/03 = 1, trovato " + (aut && aut.txt));
    ok(aut && aut.cls.includes("critico"), "(A3) 1 < 2: cella AUTISTI ROSSA (soglia 2)");

    // 14/07/2027 (D A2): q5 in RP, q1-q4 in turno -> 4 autisti, sopra soglia
    const aut2 = valoreInData("AUTISTI 3°/4° IN SEDE", '2027-07-14');
    ok(aut2 && Number(aut2.txt) === 4, "(A4) AUTISTI 14/07 = 4, trovato " + (aut2 && aut2.txt));
    ok(aut2 && !aut2.cls.includes("critico"), "(A5) 4 >= 2: cella NON rossa");

    // le vecchie righe di conteggio di Mestre NON ci sono piu'
    for (const vietata of ["PERSONALE MESTRE", "ASSENZE TOTALI", "LICENZE", "IN RP", "CAPI", "SO115", "AS presenti", "AG presenti"]) {
      ok(!riga(vietata), "(A6) riga rimossa: " + vietata);
    }
    ok(!!doc.querySelector("#lenzuolo th.estive"), "(A7) colonne TOT L / L estive / R presenti");

    // menu causale: Mis presente, SO assente
    const cella = [...doc.querySelectorAll("#lenzuolo [data-cella]")].find(c => c.dataset.cella === 'q2|2027-03-04');
    cella.click();
    const bottoni = [...doc.querySelectorAll(".menu-causale button")].map(b => b.dataset.c);
    ok(bottoni.includes('L') && bottoni.includes('Mis') && bottoni.includes('M') && bottoni.includes('R') && bottoni.includes('RM') && bottoni.includes('1') && bottoni.includes('2') && bottoni.includes('A1') && bottoni.includes('A2'), "(A8) menu con L, Mis, M, R, RM, 1, 2, A1, A2");
    ok(!bottoni.includes('SO') && !bottoni.includes('RP'), "(A8b) menu senza SO e RP");

    // prima dell'inserimento di una causale il banner NON appare
    let banner = doc.querySelector("#avviso-criticita");
    ok(banner && banner.style.display === "none", "(A9) banner nascosto prima di inserire una causale");

    // inserisco L su q2 in quel giorno: banner unico con data e motivo
    const bottoneL = [...doc.querySelectorAll(".menu-causale button")].find(b => b.dataset.c === 'L');
    if (bottoneL) bottoneL.click();
    await new Promise(r => setTimeout(r, 100));
    banner = doc.querySelector("#avviso-criticita");
    ok(banner && banner.style.display === "flex", "(A10) banner visibile dopo la causale");
    ok(banner && banner.textContent.includes("autisti 3°/4° in sede sotto 2"), "(A10b) motivo: soglia 2");
    ok(banner && banner.textContent.includes("04/03/2027"), "(A10c) data nel banner");
    ok(doc.querySelectorAll("#avviso-criticita").length === 1, "(A10d) un solo banner");
    doc.querySelector("#avviso-chiudi").click();
    ok(banner.style.display === "none", "(A11) banner chiuso con la X");

    // nota cella: hover dopo una pausa mostra lo storico azioni con data/ora
    let cellaQ2 = [...doc.querySelectorAll("#lenzuolo [data-cella]")].find(c => c.dataset.cella === 'q2|2027-03-04');
    cellaQ2.dispatchEvent(new window.MouseEvent("mouseenter", { bubbles: true }));
    await new Promise(r => setTimeout(r, 700));
    let nota = doc.querySelector(".nota-cella");
    ok(nota && /messa L/.test(nota.textContent) && /\d{2}\/\d{2}\/\d{4}/.test(nota.textContent), "(A16) hover: nota con 'messa L' + data/ora");
    ok(nota && nota.textContent.includes("04/03/2027"), "(A16b) la nota riporta il giorno della cella");
    cellaQ2.dispatchEvent(new window.MouseEvent("mouseleave", { bubbles: true }));
    ok(!doc.querySelector(".nota-cella"), "(A17) la nota sparisce all'uscita del mouse");
    // tolgo la causale: resta traccia anche della rimozione
    cellaQ2 = [...doc.querySelectorAll("#lenzuolo [data-cella]")].find(c => c.dataset.cella === 'q2|2027-03-04');
    cellaQ2.click();
    const btnVuoto = [...doc.querySelectorAll(".menu-causale button")].find(b => b.dataset.c === "");
    if (btnVuoto) btnVuoto.click();
    await new Promise(r => setTimeout(r, 100));
    cellaQ2 = [...doc.querySelectorAll("#lenzuolo [data-cella]")].find(c => c.dataset.cella === 'q2|2027-03-04');
    cellaQ2.dispatchEvent(new window.MouseEvent("mouseenter", { bubbles: true }));
    await new Promise(r => setTimeout(r, 700));
    nota = doc.querySelector(".nota-cella");
    ok(nota && /messa L/.test(nota.textContent) && /tolto/.test(nota.textContent), "(A18) la nota mostra messa + rimozione (2 azioni con data/ora)");
    cellaQ2.dispatchEvent(new window.MouseEvent("mouseleave", { bubbles: true }));

    // personale di rinforzo: ajout dal pulsante in basso, riga sotto la sede
    doc.querySelector("#btn-rinforzo").click();
    await new Promise(r => setTimeout(r, 50));
    doc.querySelector('[name="ext-cognome"]').value = 'ESTERNO';
    doc.querySelector('[name="ext-nome"]').value = 'Z';
    doc.querySelector('[name="ext-rp"]').value = 'A4';
    doc.querySelector("#ext-add").click();
    await new Promise(r => setTimeout(r, 100));
    const sep = doc.querySelector("#lenzuolo tr.rinforzo-sep");
    ok(!!sep && sep.textContent.includes("ESTERNO Z"), "(A12) riga rinforzo sotto il personale di sede (classe rinforzo-sep)");
    const extId = (JSON.parse(window.localStorage.getItem('turnario-pg-v1')).rinforzi[0] || {}).id;
    ok(!!doc.querySelector(`#lenzuolo [data-cella="${extId}|2027-03-04"]`), "(A12b) celle del rinforzo cliccabili");
    const pt2 = valoreInData("PERSONALE IN TURNO", '2027-07-14');
    ok(pt2 && Number(pt2.txt) === 4, "(A13) rinforzo SENZA causale NON contato: PERSONALE IN TURNO 14/07 = 4, trovato " + (pt2 && pt2.txt));
    // con la causale RM sulla cella del rinforzo, rientra nel conteggio
    const cellaExt = [...doc.querySelectorAll("#lenzuolo [data-cella]")].find(c => c.dataset.cella === `${extId}|2027-07-14`);
    cellaExt.click();
    const btnRM = [...doc.querySelectorAll(".menu-causale button")].find(b => b.dataset.c === 'RM');
    ok(!!btnRM, "(A13b) menu con opzione RM (rinforzo Mestre)");
    if (btnRM) btnRM.click();
    await new Promise(r => setTimeout(r, 100));
    const pt3 = valoreInData("PERSONALE IN TURNO", '2027-07-14');
    ok(pt3 && Number(pt3.txt) === 5, "(A13c) con RM sul rinforzo: PERSONALE IN TURNO 14/07 = 5, trovato " + (pt3 && pt3.txt));

    // eliminazione del rinforzo
    doc.querySelector("#btn-rinforzo-elimina").click();
    await new Promise(r => setTimeout(r, 50));
    const box = [...doc.querySelectorAll('#form-persona input[type="checkbox"]')].find(b => b.value === extId);
    ok(!!box, "(A14) rinforzo nell'elenco eliminabili");
    box.checked = true;
    doc.querySelector("#ext-del").click();
    await new Promise(r => setTimeout(r, 100));
    ok(!doc.querySelector("#lenzuolo tr.rinforzo-sep"), "(A15) riga rinforzo rimossa dopo l'eliminazione");

    // causali neutre (1, 2, A1, A2): non alterano ALCUN conteggio
    const cellaQ5 = [...doc.querySelectorAll("#lenzuolo [data-cella]")].find(c => c.dataset.cella === 'q5|2027-03-04');
    cellaQ5.click();
    const btn1 = [...doc.querySelectorAll(".menu-causale button")].find(b => b.dataset.c === '1');
    ok(!!btn1, "(A22) menu con opzione 1 (vigile prima)");
    if (btn1) btn1.click();
    await new Promise(r => setTimeout(r, 100));
    const ptN = valoreInData("PERSONALE IN TURNO", '2027-03-04');
    ok(ptN && Number(ptN.txt) === 1, "(A23) con causale 1 su q5: PERSONALE IN TURNO 04/03 resta 1, trovato " + (ptN && ptN.txt));
    const autN = valoreInData("AUTISTI 3°/4° IN SEDE", '2027-03-04');
    ok(autN && Number(autN.txt) === 1 && autN.cls.includes("critico"), "(A24) con causale 1 su q5: AUTISTI resta 1 e rosso (sotto 2), trovato " + (autN && autN.txt));

    // causale M (malattia): l'autista in malattia NON viene contato (test di PR #5, qui consolidato)
    const cellaQ1 = [...doc.querySelectorAll("#lenzuolo [data-cella]")].find(c => c.dataset.cella === 'q1|2027-07-14');
    cellaQ1.click();
    const btnM = [...doc.querySelectorAll(".menu-causale button")].find(b => b.dataset.c === 'M');
    ok(!!btnM, "(A25) menu con opzione M (malattia)");
    if (btnM) btnM.click();
    await new Promise(r => setTimeout(r, 100));
    const autM = valoreInData("AUTISTI 3°/4° IN SEDE", '2027-07-14');
    ok(autM && Number(autM.txt) === 3, "(A26) autista in M NON contato: AUTISTI 14/07 = 3 (senza M era 4), trovato " + (autM && autM.txt));
    ok(autM && !autM.cls.includes("critico"), "(A26b) 3 >= 2: cella non rossa");
    const ptM = valoreInData("PERSONALE IN TURNO", '2027-07-14');
    ok(ptM && Number(ptM.txt) === 3, "(A27) PERSONALE IN TURNO 14/07 = 3 (q1 in M non conta), trovato " + (ptM && ptM.txt));
  }

  /* ---------- scenario B: SOGLIA_AUTISTI_MIN = 5 (bundle variante) ---------- */
  {
    const window = avvia(process.env.SOGLIA_BUNDLE || '/tmp/turnario-pg-app-bundle-soglia.js');
    const doc = window.document;
    await new Promise(r => setTimeout(r, 400));
    doc.querySelector("#btn-presenze").click();
    await new Promise(r => setTimeout(r, 200));
    const { valoreInData } = leggiRighe(doc);

    const aut = valoreInData("AUTISTI 3°/4° IN SEDE", '2027-03-04');
    ok(aut && Number(aut.txt) === 1 && aut.cls.includes("critico"), "(B1) 1 < 5: cella AUTISTI ROSSA (soglia 5)");
    const aut2 = valoreInData("AUTISTI 3°/4° IN SEDE", '2027-07-14');
    ok(aut2 && Number(aut2.txt) === 4 && aut2.cls.includes("critico"), "(B2) 4 < 5: rosso anche con 4 autisti (soglia 5)");

    const cella = [...doc.querySelectorAll("#lenzuolo [data-cella]")].find(c => c.dataset.cella === 'q2|2027-03-04');
    cella.click();
    const bottoneL = [...doc.querySelectorAll(".menu-causale button")].find(b => b.dataset.c === 'L');
    if (bottoneL) bottoneL.click();
    await new Promise(r => setTimeout(r, 100));
    const banner = doc.querySelector("#avviso-criticita");
    ok(banner && banner.style.display === "flex" && banner.textContent.includes("sotto 5"), "(B3) banner con motivo 'sotto 5'");
    ok(banner && banner.textContent.includes("04/03/2027") && banner.textContent.includes("14/07/2027"), "(B4) banner con entrambe le date critiche");
  }

  console.log(failures.length ? "\nFAILED: " + failures.length : "\nALL OK");
  process.exit(failures.length ? 1 : 0);
})();
