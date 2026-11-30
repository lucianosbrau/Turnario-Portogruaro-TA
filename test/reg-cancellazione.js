// Cancellazione reversibile + recupero + omonimi (tutto in una suite).
const fs = require('fs');
const path = require('path');
const REPO = process.env.TURNARIO_REPO || path.resolve(__dirname, "..");
const { JSDOM } = require('jsdom');
const html = fs.readFileSync(REPO + "/index.html", 'utf8');
const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
const { window } = dom;
window.HTMLElement.prototype.scrollIntoView = () => {};
let failures = [];
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failures.push(m); };

const persona = (id, c, n, al) => ({ id, cognome: c, nome: n || "X", grado: "CS", rp: "A1", capoTurno: "No", dal: null, al: al || null, autista: "3°", spec: {} });
window.localStorage.setItem('turnario-pg-v1', JSON.stringify({
  personale: [
    persona("p1", "ATTIVA"),
    persona("p2", "DA_CANCELLARE"),
    persona("uscito1", "ROSSI", "MARIO", "2020-01-10"),
    persona("attivo1", "BIANCHI", "LUCA"),
  ],
  causali: { "2027": [{ p: "p2", d: "2027-05-05", c: "L" }, { p: "uscito1", d: "2027-01-05", c: "L" }] },
  rpStorico: [], exceptions: [], settings: { anno: 2027 },
}));

let conferme = { risposta: true };
let promptRisposte = { valore: null };
window.alert = () => {};
window.confirm = (t) => conferme.risposta;
window.prompt = (t, d) => (promptRisposte.valore != null ? promptRisposte.valore : d);

window.eval(fs.readFileSync(process.env.APP_BUNDLE || '/tmp/turnario-pg-app-bundle.js', 'utf8'));
const doc = window.document;
// sblocco con la password di collaudo (primo avvio: la imposta)
doc.querySelector("#blocco-pass").value = "test1234";
doc.querySelector("#blocco-pass2").value = "test1234";
doc.querySelector("#blocco-ok").click();

(async () => {
  await new Promise(r => setTimeout(r, 400));
  const st = () => JSON.parse(window.localStorage.getItem('turnario-pg-v1'));
  const persone = () => st().personale;
  const nomiHome = () => [...doc.querySelectorAll("#tabella-personale tbody td.nome")].map(x => x.textContent);

  // 1) home filtrata: solo gli attivi (p1, attivo1; non p2? p2 e' attiva... uso uscito1 come non attivo)
  ok(nomiHome().some(t => t.includes("ATTIVA")) && nomiHome().some(t => t.includes("BIANCHI")), "(1) Home filtrata mostra gli attivi");
  ok(!nomiHome().some(t => t.includes("ROSSI")), "(1b) Home filtrata nasconde l'uscito (ROSSI)");

  // 2) cancellazione p2 dal modale: reversibile, archivio intatto
  doc.querySelector("#btn-cancella-persona").click();
  const box = [...doc.querySelectorAll('#form-persona input[type="checkbox"]')].find(b => b.value === "p2");
  ok(!!box, "(2) p2 nell'elenco cancellabili");
  box.checked = true;
  doc.querySelector("#canc-ok").click();
  const p2 = st().personale.find(x => x.id === "p2");
  ok(p2 && p2.eliminato === true, "(3) p2 eliminata in modo reversibile (flag, non rimozione)");
  ok(st().personale.length === 4, "(3b) l'archivio non perde la persona");
  ok((st().causali["2027"] || []).some(c => c.p === "p2"), "(3c) le causali di p2 restano in archivio");
  ok(!nomiHome().some(t => t.includes("DA_CANCELLARE")), "(4) Home filtrata nasconde la cancellata");

  // 3) tolgo il filtro: compare con dicitura (cancellata)
  doc.querySelector("#solo-attivi-home").checked = false;
  doc.querySelector("#solo-attivi-home").dispatchEvent(new window.Event("change", { bubbles: true }));
  ok(nomiHome().some(t => t.includes("DA_CANCELLARE") && t.includes("(cancellata)")), "(5) senza filtro la cancellata compare con dicitura");
  doc.querySelector("#solo-attivi-home").checked = true;
  doc.querySelector("#solo-attivi-home").dispatchEvent(new window.Event("change", { bubbles: true }));

  // 4) recupero dal modale Cancella personale
  doc.querySelector("#btn-cancella-persona").click();
  const recBtn = [...doc.querySelectorAll("#form-persona button")].find(b => b.id.startsWith("rec-p2"));
  ok(!!recBtn, "(6) pulsante Recupera per p2 nel modale");
  recBtn.click();
  const p2b = st().personale.find(x => x.id === "p2");
  ok(p2b && !p2b.eliminato, "(7) p2 recuperata");
  ok(nomiHome().some(t => t.includes("DA_CANCELLARE")) && !nomiHome().some(t => t.includes("(cancellata)")), "(8) Home filtrata mostra di nuovo p2 senza dicitura");

  // 5) omonimi: reinserisco l'USCITO e accetto il recupero
  const compilaForm = (cognome, nome) => {
    doc.querySelector("[name='cognome']").value = cognome;
    doc.querySelector("[name='nome']").value = nome;
    doc.querySelector("#fp-salva").click();
  };
  doc.querySelector("#btn-nuova-persona").click();
  await new Promise(r => setTimeout(r, 100));
  conferme.risposta = true;
  compilaForm('ROSSI', 'MARIO');
  let pp = persone();
  ok(pp.length === 4, "(9) recupero omonimo uscito: nessun doppione creato");
  const rossi = pp.find(p => p.cognome === 'ROSSI');
  ok(rossi && rossi.al === null, "(9b) ROSSI MARIO recuperata: di nuovo in servizio");
  ok((st().causali["2027"] || []).some(c => c.p === 'uscito1'), "(9c) lo storico causali del recuperato resta intatto");

  // 6) doppione ATTIVO: si crea solo con nome diverso
  doc.querySelector("#btn-nuova-persona").click();
  await new Promise(r => setTimeout(r, 100));
  conferme.risposta = true;
  promptRisposte.valore = 'VERDI GIANNI';
  compilaForm('BIANCHI', 'LUCA');
  pp = persone();
  ok(pp.some(p => p.cognome === 'VERDI' && p.nome === 'GIANNI'), '(10) doppione attivo: creato SOLO il nome diverso (VERDI GIANNI)');
  ok(pp.filter(p => p.cognome === 'BIANCHI' && p.nome === 'LUCA').length === 1, "(10b) il BIANCHI LUCA originale non e' duplicato");

  // 7) rifiuto il recupero + annullo la rinomina: nessun record creato
  doc.querySelector("#btn-nuova-persona").click();
  await new Promise(r => setTimeout(r, 100));
  const nPrima = persone().length;
  const stUscita = st();
  stUscita.personale.find(p => p.cognome === 'ROSSI').al = '2020-01-10';
  window.localStorage.setItem('turnario-pg-v1', JSON.stringify(stUscita));
  conferme.risposta = false; promptRisposte.valore = null;
  compilaForm('ROSSI', 'MARIO');
  await new Promise(r => setTimeout(r, 100));
  ok(persone().length === nPrima, "(11) rifiutato il recupero e annullata la rinomina: nessun record creato");

  console.log(failures.length ? "\nFAILED: " + failures.length : "\nALL OK");
  process.exit(failures.length ? 1 : 0);
})();
