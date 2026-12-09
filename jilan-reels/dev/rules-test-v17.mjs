// Jilan Reels rules v1.7 tests (message requests). Run in Cloud Shell:
//   npm i firebase@10 && firebase emulators:exec --only firestore --project demo-jr "node rules-test-v17.mjs"
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, writeBatch, serverTimestamp, getDoc, updateDoc, setDoc, collection } from 'firebase/firestore';
const EH = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const [EHOST, EPORT] = EH.split(':');
const P = 'demo-jr', H = 'http://' + EH;
await fetch(`${H}/emulator/v1/projects/${P}/databases/(default)/documents`, { method: 'DELETE' });
const B = `${H}/v1/projects/${P}/databases/(default)/documents`;
async function seed(path, fields) {
  const f = {}; for (const [k, v] of Object.entries(fields)) f[k] = typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v };
  const x = await fetch(`${B}/${path}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: f }) });
  if (!x.ok) throw new Error('seed ' + path + ' ' + x.status);
}
for (const u of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k']) await seed('users/' + u, { name: u.toUpperCase(), username: 'user_' + u, followers: 0, following: 0, videoCount: 0 });
await seed('users/c', { name: 'C', username: 'user_c', followers: 0, following: 0, videoCount: 0, dm: 'friends' });
for (const p of ['a_d', 'd_a', 'i_j', 'j_i']) await seed('follows/' + p, { at: 'x' });
const dbs = {};
function db(u) {
  if (dbs[u]) return dbs[u];
  const app = initializeApp({ projectId: P, apiKey: 'x' }, 'app-' + u);
  const d = getFirestore(app); connectFirestoreEmulator(d, EHOST, Number(EPORT), { mockUserToken: { user_id: u, sub: u } });
  return dbs[u] = d;
}
const tid = (x, y) => [x, y].sort().join('_');
function newThread(u, o, extra = {}, msg = {}) {
  const d = db(u), mem = [u, o].sort(), t = doc(d, 'threads', tid(u, o)), m = doc(collection(t, 'messages'));
  const b = writeBatch(d);
  b.set(t, Object.assign({ members: mem, names: { [u]: { name: u, username: 'user_' + u }, [o]: { name: o, username: 'user_' + o } }, last: 'hi', lastAt: serverTimestamp(), lastFrom: u, createdAt: serverTimestamp(), seen: { [u]: 1 } }, extra));
  b.set(m, Object.assign({ from: u, text: 'hi', createdAt: serverTimestamp() }, msg));
  return b.commit();
}
function sendMore(u, o, msg = {}, thr = {}) {
  const d = db(u), t = doc(d, 'threads', tid(u, o)), m = doc(collection(t, 'messages')), b = writeBatch(d);
  b.update(t, Object.assign({ last: 'more', lastAt: serverTimestamp(), lastFrom: u }, thr));
  b.set(m, Object.assign({ from: u, text: 'more', createdAt: serverTimestamp() }, msg));
  return b.commit();
}
const PH = 'data:image/jpeg;base64,AAAA';
let ok = 0, bad = 0;
async function t(name, p, want) {
  let got; try { await p(); got = true; } catch (e) { got = false; if (want && e.code !== 'permission-denied') console.log('   err', e.message); }
  if (got === want) { ok++; console.log('OK  ', name); } else { bad++; console.log('FAIL', name, 'got', got); }
}
await t('mutual a-d direct chat (old style) allowed', () => newThread('a', 'd'), true);
await t('mutual a-d second message allowed', () => sendMore('a', 'd'), true);
await t('mutual d photo allowed', () => sendMore('d', 'a', { media: PH, text: 'Photo' }), true);
await t('non-mutual old-style chat a->e denied', () => newThread('a', 'e'), false);
await t('forge state ok on create a->e denied', () => newThread('a', 'e', { state: 'ok' }), false);
await t('request with reqFrom=other denied', () => newThread('a', 'e', { state: 'req', reqFrom: 'e' }), false);
await t('request with photo denied', () => newThread('a', 'e', { state: 'req', reqFrom: 'a' }, { media: PH }), false);
await t('request a->b allowed', () => newThread('a', 'b', { state: 'req', reqFrom: 'a' }), true);
await t('b can read request messages', () => getDoc(doc(db('b'), 'threads', tid('a', 'b'))), true);
await t('g (outsider) cannot read', () => getDoc(doc(db('g'), 'threads', tid('a', 'b'))), false);
await t('a 2nd message before accept denied', () => sendMore('a', 'b'), false);
await t('a photo before accept denied', () => sendMore('a', 'b', { media: PH, text: 'Photo' }), false);
await t('b reply before accept denied', () => sendMore('b', 'a'), false);
await t('b seen before accept denied (no read receipt)', () => updateDoc(doc(db('b'), 'threads', tid('a', 'b')), { seen: { a: 1, b: 2 } }), false);
await t('b typing before accept denied', () => updateDoc(doc(db('b'), 'threads', tid('a', 'b')), { typing: { b: 2 } }), false);
await t('a sets state ok himself denied', () => updateDoc(doc(db('a'), 'threads', tid('a', 'b')), { state: 'ok' }), false);
await t('a sends with state ok (not mutual) denied', () => sendMore('a', 'b', {}, { state: 'ok' }), false);
await t('b accepts allowed', () => updateDoc(doc(db('b'), 'threads', tid('a', 'b')), { state: 'ok', seen: { a: 1, b: 3 } }), true);
await t('after accept b replies', () => sendMore('b', 'a'), true);
await t('after accept a sends more', () => sendMore('a', 'b'), true);
await t('after accept a photo', () => sendMore('a', 'b', { media: PH, text: 'Photo' }), true);
await t('after accept typing', () => updateDoc(doc(db('b'), 'threads', tid('a', 'b')), { typing: { b: 5 } }), true);
await t('friends-only c: request a->c denied', () => newThread('a', 'c', { state: 'req', reqFrom: 'a' }), false);
await t('request a->e allowed', () => newThread('a', 'e', { state: 'req', reqFrom: 'a' }), true);
await t('a cannot delete own request', () => updateDoc(doc(db('a'), 'threads', tid('a', 'e')), { state: 'del' }), false);
await t('e deletes request allowed', () => updateDoc(doc(db('e'), 'threads', tid('a', 'e')), { state: 'del' }), true);
await t('a sends again after delete denied', () => sendMore('a', 'e'), false);
await t('a re-requests after delete denied', () => newThread('a', 'e', { state: 'req', reqFrom: 'a' }), false);
await t('e cannot accept deleted request', () => updateDoc(doc(db('e'), 'threads', tid('a', 'e')), { state: 'ok' }), false);
await t('request a->f allowed', () => newThread('a', 'f', { state: 'req', reqFrom: 'a' }), true);
await t('f blocks a + removes request (one batch)', () => { const d = db('f'), b = writeBatch(d); b.set(doc(d, 'users', 'f', 'blocks', 'a'), { at: serverTimestamp() }); b.update(doc(d, 'threads', tid('a', 'f')), { state: 'del' }); return b.commit(); }, true);
await t('blocked a cannot request f (new thread k path check: a->f again)', () => newThread('a', 'f', { state: 'req', reqFrom: 'a' }), false);
await t('a request to h allowed (control)', () => newThread('a', 'h', { state: 'req', reqFrom: 'a' }), true);
await seed('users/g/blocks/a', { at: 'x' });
await t('g blocked a: request a->g denied', () => newThread('a', 'g', { state: 'req', reqFrom: 'a' }), false);
await t('mutual i->j: request then delete', async () => { await newThread('i', 'j', { state: 'req', reqFrom: 'i' }); await updateDoc(doc(db('j'), 'threads', tid('i', 'j')), { state: 'del' }); }, true);
await t('mutual i can still message (state->ok)', () => sendMore('i', 'j', {}, { state: 'ok' }), true);
await t('dm setting friends allowed', () => updateDoc(doc(db('k'), 'users', 'k'), { dm: 'friends' }), true);
await t('dm setting bad value denied', () => updateDoc(doc(db('k'), 'users', 'k'), { dm: 'xyz' }), false);
await t('dm setting all allowed', () => updateDoc(doc(db('k'), 'users', 'k'), { dm: 'all' }), true);
await t('others cannot set my dm', () => updateDoc(doc(db('a'), 'users', 'k'), { dm: 'friends' }), false);
console.log(`\n${ok} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
