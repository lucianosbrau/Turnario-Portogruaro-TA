// Password di accesso: imposta/verifica/cambia e la regola "mai restare senza
// lucchetto" (un cambio rifiutato lascia la vecchia password valida).
const store = {};
globalThis.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
};
const lock = await import(process.env.LOCK_BUNDLE || '/tmp/turnario-pg-lock-bundle.mjs');

let failures = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failures++; };

ok(!lock.haPassword(), '(1) nessuna password all\'inizio');
await lock.impostaPassword('test1234');
ok(lock.haPassword(), '(2) password impostata');
ok(await lock.verificaPassword('test1234'), '(3) verifica corretta');
ok(!(await lock.verificaPassword('sbagliata')), '(4) verifica errata rifiutata');
let err = null;
try { await lock.impostaPassword('altra', true); } catch (e) { err = e; }
ok(!!err, '(5) seconda impostazione rifiutata');
err = null;
try { await lock.cambiaPassword('sbagliata', 'nuova123'); } catch (e) { err = e; }
ok(!!err && (await lock.verificaPassword('test1234')), '(6) cambio con vecchia errata rifiutato: resta la vecchia valida');
err = null;
try { await lock.cambiaPassword('test1234', 'abc'); } catch (e) { err = e; }
ok(!!err && (await lock.verificaPassword('test1234')), '(7) nuova troppo corta rifiutata: resta la vecchia valida');
await lock.cambiaPassword('test1234', 'nuova123');
ok(await lock.verificaPassword('nuova123') && !(await lock.verificaPassword('test1234')), '(8) cambio riuscito');
ok(store['turnario-pg-lock'] && !store['turnario-pg-lock'].includes('test1234') && !store['turnario-pg-lock'].includes('nuova123'), '(9) in localStorage c\'e solo l\'hash, mai la password in chiaro');

console.log(failures ? '\nFAILED: ' + failures : '\nALL OK');
process.exit(failures ? 1 : 0);
