// Test de non-régression de la protection des pages (sans Supabase ni navigateur) : npm test
const ts = require('typescript'), fs = require('fs'), path = require('path');
const js = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/lib/supabase/middleware.ts'), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
class Jar { constructor(i) { this.m = new Map(Object.entries(i || {})); }
  set(n, v) { if (typeof n === 'object') { v = n.value; n = n.name; } this.m.set(n, v); }
  get(n) { return this.m.has(n) && this.m.get(n) !== '__del__' ? { value: this.m.get(n) } : undefined; }
  getAll() { return [...this.m].filter(([, v]) => v !== '__del__').map(([name, value]) => ({ name, value })); }
  delete(n) { this.m.set(n, '__del__'); } }
let USER = null;
const client = { auth: { getUser: async () => ({ data: { user: USER } }), signOut: async () => { USER = null; } } };
const NextResponse = { next: () => ({ type: 'next', cookies: new Jar() }), redirect: (u) => ({ type: 'redirect', to: u.pathname + (u.search || ''), cookies: new Jar() }) };
const mod = { exports: {} };
new Function('require', 'module', 'exports', js)((r) => ({ '@supabase/ssr': { createServerClient: () => client }, 'next/server': { NextResponse }, './env': { SUPABASE_URL: 'u', SUPABASE_KEY: 'k' } }[r]), mod, mod.exports);

let failed = 0;
async function t(label, p, user, cookies, expect) {
  USER = user;
  const r = await mod.exports.updateSession({ nextUrl: { pathname: p, search: '', clone() { return { pathname: this.pathname, search: '' }; } }, cookies: new Jar(cookies) });
  const got = r.type === 'redirect' ? 'REDIRECT ' + r.to : 'servie';
  if (got !== expect) failed++;
  console.log((got === expect ? 'OK    ' : 'ÉCHEC ') + label + (got === expect ? '' : ` (attendu ${expect}, obtenu ${got})`));
  return r;
}
(async () => {
  const now = Date.now(), old = String(now - 30 * 60000);
  await t('visiteur : page d’accueil', '/', null, {}, 'servie');
  await t('visiteur : connexion', '/connexion', null, {}, 'servie');
  await t('visiteur : inscription', '/inscription', null, {}, 'servie');
  await t('visiteur : lien de confirmation e-mail', '/auth/confirm', null, {}, 'servie');
  await t('visiteur : robots.txt', '/robots.txt', null, {}, 'servie');
  await t('visiteur : page privée → connexion', '/admin', null, {}, 'REDIRECT /connexion');
  await t('connecté actif récemment', '/enseignant', { id: 'u' }, { dav_last: String(now - 60000) }, 'servie');
  await t('connecté inactif 30 min → connexion', '/enseignant', { id: 'u' }, { dav_last: old }, 'REDIRECT /connexion?expire=1');
  await t('connecté sans cookie d’activité', '/enseignant', { id: 'u' }, {}, 'servie');
  await t('connecté ouvre /connexion → accueil', '/connexion', { id: 'u' }, {}, 'REDIRECT /');
  // Reconnexion après déconnexion : un ancien cookie d'activité ne doit pas re-déconnecter
  const jar = { dav_last: old };
  const out = await t('déconnecté avec ancien cookie : /connexion', '/connexion', null, jar, 'servie');
  out.cookies.m.forEach((v, k) => { jar[k] = v; });
  await t('reconnexion : première page', '/enseignant', { id: 'u' }, Object.fromEntries(Object.entries(jar).filter(([, v]) => v !== '__del__')), 'servie');
  console.log(failed ? `\n${failed} test(s) en échec` : '\nTous les tests passent');
  process.exit(failed ? 1 : 0);
})();
