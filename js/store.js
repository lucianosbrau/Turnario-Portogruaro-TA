// Archivio dati: tutto in locale (localStorage del browser di QUESTO PC)
// + copia di sicurezza export/import JSON. Nessuna sincronizzazione, nessun cloud.
import { SEED } from "./seed-data.js";
import { ANNO_DEFAULT, APP_VERSION } from "./config.js";

const KEY = "turnario-pg-v1";

let state = null;

export function getState() {
  if (!state) load();
  return state;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      // protezione: al primo avvio di una nuova versione dell'app,
      // salva una copia intatta dell'archivio precedente prima di usarlo
      let parsed;
      try { parsed = JSON.parse(raw); } catch { parsed = null; }
      if (parsed && parsed.__appVersion !== APP_VERSION) {
        archiviaSnapshot(raw);
      }
      state = parsed || seedInit();
      migrAutista();
      state.__appVersion = APP_VERSION;
      if (!state.settings) { state.settings = { anno: ANNO_DEFAULT }; }
      if (!Array.isArray(state.rinforzi)) state.rinforzi = [];
      // NON si usa save(): l'apertura dell'app non e' una modifica.
      saveLocal();
    } else {
      state = seedInit();
      migrAutista();
      state.__appVersion = APP_VERSION;
      saveLocal();
    }
  } catch {
    state = seedInit();
    migrAutista();
    state.__appVersion = APP_VERSION;
    save();
  }
}

// migrazione: i vecchi valori "1".."4" di autista diventano "1°".."4°"
function migrAutista() {
  for (const p of state.personale || []) {
    if (p.autista === "1" || p.autista === "2" || p.autista === "3" || p.autista === "4") {
      p.autista += "°";
    }
  }
}

function seedInit() {
  const s = JSON.parse(JSON.stringify(SEED));
  s.exceptions = s.exceptions || [];
  s.rinforzi = s.rinforzi || [];
  s.settings = s.settings || { anno: ANNO_DEFAULT };
  return s;
}

// personale di rinforzo esterno: vive SOLO nella pagina Presenze (riga sotto
// il personale di sede), non in anagrafica. Un solo PC: niente lapidi, la
// cancellazione rimuove la voce.
export function addRinforzo(dati) {
  if (!Array.isArray(state.rinforzi)) state.rinforzi = [];
  const p = {
    id: "ext-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7),
    cognome: dati.cognome, nome: dati.nome, rp: dati.rp || "",
  };
  state.rinforzi.push(p);
  save();
  return p;
}

export function deleteRinforzo(id) {
  if (!Array.isArray(state.rinforzi)) return;
  const i = state.rinforzi.findIndex(r => r.id === id);
  if (i >= 0) state.rinforzi.splice(i, 1);
  save();
}

export function rinforziAttivi() {
  return (state.rinforzi || []).slice();
}

export function save() {
  state.__aggiornatoAl = new Date().toISOString();
  localStorage.setItem(KEY, JSON.stringify(state));
}

// salvataggio senza aggiornare il timestamp delle modifiche
export function saveLocal() {
  localStorage.setItem(KEY, JSON.stringify(state));
}

// icrea nuovo id per una persona
export function newId() {
  return "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

export function addPerson(p) {
  p.id = newId();
  state.personale.push(p);
  save();
  return p;
}

export function updatePerson(p) {
  const i = state.personale.findIndex(x => x.id === p.id);
  if (i >= 0) state.personale[i] = p;
  save();
}

export function deletePerson(id) {
  const p = state.personale.find(x => x.id === id);
  if (!p || p.eliminato) return;
  p.eliminato = true;   // cancellazione reversibile: sparisce dalla compilazione, i dati restano
  save();
}

export function recuperaPersona(id) {
  const p = state.personale.find(x => x.id === id);
  if (!p || !p.eliminato) return;
  delete p.eliminato;
  if (p.al && p.al < todayIsoSafe()) p.al = null;
  save();
}

function todayIsoSafe() {
  return new Date().toISOString().slice(0, 10);
}

// causali di un anno -> mappa { "personaId|data": codice }
export function mappaCausali(anno) {
  const m = {};
  for (const c of (state.causali?.[anno] || [])) {
    if (c.c) m[c.p + "|" + c.d] = c.c;
  }
  return m;
}

// ogni azione su una cella (messa / tolta) lascia traccia con data e ora:
// serve per la "nota" che appare al passaggio del mouse sulla cella
function logAzione(entry, codice, t) {
  if (!Array.isArray(entry.log)) entry.log = [];
  entry.log.push({ c: codice, t });
  if (entry.log.length > 50) entry.log.splice(0, entry.log.length - 50);
}

export function setCausale(anno, personId, date, codice) {
  if (!state.causali) state.causali = {};
  if (!state.causali[anno]) state.causali[anno] = [];
  const arr = state.causali[anno];
  const i = arr.findIndex(x => x.p === personId && x.d === date);
  const t = Date.now();
  // togliere una causale non cancella la voce: resta con c="" e il suo log
  if (!codice) {
    if (i >= 0) { arr[i].c = ""; logAzione(arr[i], "", t); }
    else arr.push({ p: personId, d: date, c: "", log: [{ c: "", t }] });
  } else if (i >= 0) { arr[i].c = codice; logAzione(arr[i], codice, t); }
  else arr.push({ p: personId, d: date, c: codice, log: [{ c: codice, t }] });
  save();
}

// storico delle azioni su una cella: [{ c: codice|"", t: timestamp }]
export function storicoCella(anno, personId, date) {
  const arr = (state.causali && state.causali[anno]) || [];
  const e = arr.find(x => x.p === personId && x.d === date);
  return (e && e.log) || [];
}

// cambio RP definitivo con decorrenza -> chiude il precedente e ne apre uno nuovo
export function cambioRpDefinitivo(personId, nuovoRp, dalIso) {
  const p = state.personale.find(x => x.id === personId);
  if (!p) return;
  // chiudo gli intervalli aperti che contengono la nuova data
  for (const s of state.rpStorico || []) {
    if (s.p === personId && (!s.al || s.al >= dalIso) && (!s.dal || s.dal <= dalIso)) {
      s.al = isoSottrai(dalIso);
    }
  }
  // il RP base (p.rp) e' quello ATTUALE: per rispettare la decorrenza si
  // archivia anche il rp VECCHIO valido fino al giorno prima
  if (p.rp && p.rp !== nuovoRp) {
    state.rpStorico.push({ p: personId, rp: p.rp, dal: null, al: isoSottrai(dalIso) });
  }
  state.rpStorico.push({ p: personId, rp: nuovoRp, dal: dalIso, al: null });
  p.rp = nuovoRp;
  save();
}

// cambio RP solo per un mese (eccezione)
export function setEccezioneMese(personId, mese, rp) {
  state.exceptions = state.exceptions || [];
  const i = state.exceptions.findIndex(e => e.p === personId && e.mese === mese);
  if (!rp) { if (i >= 0) state.exceptions.splice(i, 1); }
  else if (i >= 0) state.exceptions[i].rp = rp;
  else state.exceptions.push({ p: personId, mese, rp });
  save();
}

function isoSottrai(iso) {
  const dt = new Date(Date.parse(iso + "T00:00:00Z") - 86400000);
  return dt.toISOString().slice(0, 10);
}

export function setAnno(anno) {
  state.settings.anno = anno;
  save();
}

export function exportJson() {
  return JSON.stringify(state, null, 2);
}

export function importJson(testo) {
  const s = JSON.parse(testo);
  if (!s || !Array.isArray(s.personale)) throw new Error("File non valido");
  // un backup VUOTO non deve mai sovrascrivere un archivio pieno
  if (!s.personale.length && (state?.personale || []).length) {
    throw new Error("Backup vuoto: importazione rifiutata per non cancellare l'archivio attuale");
  }
  if (!s.settings) s.settings = { anno: ANNO_DEFAULT };
  if (!s.exceptions) s.exceptions = [];
  if (!s.rpStorico) s.rpStorico = [];
  if (!Array.isArray(s.rinforzi)) s.rinforzi = [];
  const raw = localStorage.getItem(KEY);
  if (raw) archiviaSnapshot(raw);   // al sicuro prima di toccare
  state = s;
  state.__appVersion = APP_VERSION;
  save();
}

// storico delle copie di sicurezza interne: ogni volta che l'archivio sta per
// essere sovrascritto (nuova versione dell'app o import di un backup) la copia
// precedente viene ARCHIVIATA con data, non cancellata, finche' c'e' spazio.
const SNAP_KEY = KEY + "-storico";
const SNAP_MAX_N = 10;
const SNAP_MAX_BYTES = 2000000;

function leggiStorico() {
  try { return JSON.parse(localStorage.getItem(SNAP_KEY) || "[]") || []; }
  catch { return []; }
}

function archiviaSnapshot(raw) {
  if (!raw) return;
  try {
    const arch = leggiStorico();
    if (arch.length && arch[arch.length - 1].raw === raw) return;
    arch.push({ t: new Date().toISOString(), raw });
    let s = JSON.stringify(arch);
    while (arch.length > 1 && (arch.length > SNAP_MAX_N || s.length > SNAP_MAX_BYTES)) {
      arch.shift();
      s = JSON.stringify(arch);
    }
    localStorage.setItem(SNAP_KEY, s);
  } catch { /* storage pieno: mantengo solo l'ultima */
    try { localStorage.setItem(KEY + "-snapshot", raw); } catch {}
  }
}

// elenco delle copie archiviate (dalla piu' vecchia alla piu' recente)
export function listaSnapshots() {
  return leggiStorico().map(s => {
    let nPers = 0;
    try { nPers = (JSON.parse(s.raw).personale || []).length; } catch {}
    return { t: s.t, nPers };
  });
}

// ripristina una copia specifica dello storico (indice come in listaSnapshots)
export function ripristinaDaSnapshot(idx) {
  const arch = leggiStorico();
  if (idx < 0 || idx >= arch.length) return false;
  state = JSON.parse(arch[idx].raw);
  state.__appVersion = APP_VERSION;
  save();
  return true;
}

// ripristina l'ultima copia di sicurezza (snapshot fatto al cambio versione)
export function ripristinaSnapshot() {
  const arch = leggiStorico();
  if (!arch.length) {
    const raw = localStorage.getItem(KEY + "-snapshot");
    if (!raw) return false;
    state = JSON.parse(raw);
    state.__appVersion = APP_VERSION;
    save();
    return true;
  }
  return ripristinaDaSnapshot(arch.length - 1);
}

// data dell'ultima copia di sicurezza JSON scaricata (promemoria periodico)
const BACKUP_KEY = KEY + "-ultimo-backup";
export function segnaBackupFatto() {
  localStorage.setItem(BACKUP_KEY, new Date().toISOString());
}
export function ultimoBackup() {
  return localStorage.getItem(BACKUP_KEY);
}

export function resetToSeed() {
  state = seedInit();
  save();
}
