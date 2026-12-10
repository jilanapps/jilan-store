// Jilan Reels rules v1.9 tests (optional 'fx' edit data + v1.8 checks). Run in Cloud Shell:
//   npm i firebase@10 && firebase emulators:exec --only firestore --project demo-jr "node rules-test-v19.mjs"
import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, writeBatch, serverTimestamp, collection, increment } from 'firebase/firestore';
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
await seed('users/a', { name: 'A', username: 'user_a', followers: 0, following: 0, videoCount: 0 });
const app = initializeApp({ projectId: P, apiKey: 'x' }, 'app-a');
const d = getFirestore(app); connectFirestoreEmulator(d, EHOST, Number(EPORT), { mockUserToken: { user_id: 'a', sub: 'a' } });
const CL = 'https://res.cloudinary.com/rw1wri3w/';
function vmap(id, dur, extra = {}) {
  return Object.assign({ publicId: id, url: CL + 'video/upload/q_auto,f_auto/' + id, thumb: CL + 'video/upload/so_0,w_360,c_limit,q_auto/' + id + '.jpg', duration: dur, w: 540, h: 960, bytes: 15000000 }, extra);
}
function post(video, extra = {}) {
  const ref = doc(collection(d, 'videos')), b = writeBatch(d);
  b.set(ref, Object.assign({ ownerUid: 'a', ownerName: 'A', ownerUsername: 'user_a', caption: 'test', tags: [], video, likeCount: 0, commentCount: 0, createdAt: serverTimestamp(), hidden: false }, extra));
  b.update(doc(d, 'users', 'a'), { videoCount: increment(1), lastVideo: ref.id });
  return b.commit();
}
let ok = 0, bad = 0;
async function t(name, p, want) {
  let got; try { await p(); got = true; } catch (e) { got = false; if (want && e.code !== 'permission-denied') console.log('   err', e.message); }
  if (got === want) { ok++; console.log('OK  ', name); } else { bad++; console.log('FAIL', name, 'got', got); }
}
await t('60 s video allowed', () => post(vmap('jr/v60', 60)), true);
await t('180 s video allowed', () => post(vmap('jr/v180', 180)), true);
await t('240.5 s video allowed', () => post(vmap('jr/v240', 240.5)), true);
await t('300 s video allowed', () => post(vmap('jr/v300', 300)), true);
await t('301 s video allowed (rounding margin)', () => post(vmap('jr/v301', 301)), true);
await t('301.5 s video denied', () => post(vmap('jr/v3015', 301.5)), false);
await t('302 s video denied', () => post(vmap('jr/v302', 302)), false);
await t('600 s video denied', () => post(vmap('jr/v600', 600)), false);
await t('0 s video denied', () => post(vmap('jr/v0', 0)), false);
await t('coverSec 290 allowed', () => post(vmap('jr/vc290', 300), { coverSec: 290 }), true);
await t('coverSec 302 denied', () => post(vmap('jr/vc302', 300), { coverSec: 302 }), false);
await t('bytes 100 MB allowed', () => post(vmap('jr/vb100', 300, { bytes: 104857600 })), true);
await t('bytes over 100 MB denied', () => post(vmap('jr/vb101', 300, { bytes: 104857601 })), false);
await t('wrong Cloudinary url denied', () => post(vmap('jr/vbad', 120, { url: 'https://evil.example/x.mp4' })), false);
await t('photo post allowed', () => post({ publicId: 'jr/p1', url: CL + 'image/upload/q_auto,f_auto/jr/p1', thumb: CL + 'image/upload/w_360,c_limit,q_auto/jr/p1.jpg', duration: 7, type: 'photo' }), true);
await t('fx edit data allowed', () => post(vmap('jr/fx1', 30), { fx: JSON.stringify({ v: 1, s: 2, e: 32, sp: 1, f: 'warm', it: [{ t: 'Hello', x: 0.5, y: 0.4, z: 0.06, c: '#fff' }] }) }), true);
await t('fx with voice-over link allowed', () => post(vmap('jr/fx2', 20), { fx: JSON.stringify({ v: 1, s: 0, e: 20, sp: 1, vo: CL + 'video/upload/jilan-reels/voice1', vv: 0.35 }) }), true);
await t('fx not a string denied', () => post(vmap('jr/fx3', 20), { fx: { v: 1 } }), false);
await t('fx over 8000 chars denied', () => post(vmap('jr/fx4', 20), { fx: 'x'.repeat(8001) }), false);
await t('fx with bad word denied', () => post(vmap('jr/fx5', 20), { fx: JSON.stringify({ v: 1, it: [{ t: 'porn' }] }) }), false);
await t('unknown field still denied', () => post(vmap('jr/fx6', 20), { fx2: 'x' }), false);
await t('other user cannot post as a', async () => {
  const app2 = initializeApp({ projectId: P, apiKey: 'x' }, 'app-z'); const d2 = getFirestore(app2);
  connectFirestoreEmulator(d2, EHOST, Number(EPORT), { mockUserToken: { user_id: 'z', sub: 'z' } });
  const ref = doc(collection(d2, 'videos')), b = writeBatch(d2);
  b.set(ref, { ownerUid: 'a', ownerName: 'A', ownerUsername: 'user_a', caption: 'x', tags: [], video: vmap('jr/vz', 100), likeCount: 0, commentCount: 0, createdAt: serverTimestamp(), hidden: false });
  return b.commit();
}, false);
console.log(`\n${ok} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
