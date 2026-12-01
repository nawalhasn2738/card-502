const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const variables = {
  apiKey: 'EXPO_PUBLIC_FIREBASE_API_KEY',
  authDomain: 'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
  projectId: 'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
  storageBucket: 'EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET',
  messagingSenderId: 'EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
  appId: 'EXPO_PUBLIC_FIREBASE_APP_ID',
};
// Exercise the source modules in isolated environments, with SDK boundary spies.
// These tests make no network requests and do not establish live persistence.
function load(env = {}, sdk = {}) {
  const calls = [];
  const context = vm.createContext({
    process: { env },
    initializeApp: (config) => { calls.push(config); return {}; },
    getApps: () => [], getApp: () => ({}), getFirestore: () => ({}),
    ...sdk,
  });
  const evaluate = (file) => {
    const source = fs.readFileSync(path.join(__dirname, '../src/services', file), 'utf8')
      .replace(/import\s+[\s\S]*?from\s+['"][^'"]+['"];?/g, '')
      .replace(/export\s+(?=(?:const|async function)\b)/g, '')
      .replace(/export\s*\{[^}]*\};?/g, '');
    vm.runInContext(source, context, { filename: file });
  };
  evaluate('firebaseConfig.js');
  evaluate('firebase.js');
  evaluate('historyService.js');
  return { calls, run: (source) => vm.runInContext(source, context) };
}

test('absent, empty and whitespace configuration fails safely before SDK initialization', async () => {
  for (const value of [undefined, '', '   ']) {
    const env = Object.fromEntries(Object.values(variables).map((name) => [name, value]));
    const app = load(env);
    assert.equal(app.run('db'), null);
    assert.equal(app.run('isFirebaseInitialized'), false);
    assert.equal(app.calls.length, 0);
    const message = app.run('initializationError.message');
    for (const name of Object.values(variables)) assert.ok(message.includes(name));
    assert.match(message, /Copy .env.example to .env/);
    const fetched = await app.run('fetchGames()');
    assert.equal(fetched.success, false);
    assert.equal(fetched.games.length, 0);
    assert.equal(fetched.error, message);
    const saved = await app.run('saveGame({ winnerName: "Local test" })');
    assert.equal(saved.success, false);
    assert.equal(saved.error, message);
  }
});

test('each missing field is identified without exposing configured values', () => {
  for (const missing of Object.values(variables)) {
    const env = Object.fromEntries(Object.values(variables).map((name) => [name, 'private-test-value']));
    delete env[missing];
    const app = load(env);
    const message = app.run('initializationError.message');
    assert.ok(message.includes(missing));
    for (const name of Object.values(variables).filter((name) => name !== missing)) {
      assert.equal(message.includes(name), false);
    }
    assert.equal(message.includes('private-test-value'), false);
    assert.equal(app.calls.length, 0);
  }
});

test('six environment values are trimmed and passed to modular initialization', () => {
  const env = Object.fromEntries(Object.values(variables).map((name) => [name, '  value-' + name + '  ']));
  const app = load(env);
  assert.equal(app.calls.length, 1);
  for (const [field, name] of Object.entries(variables)) assert.equal(app.calls[0][field], 'value-' + name);
  assert.equal(app.run('isFirebaseInitialized'), true);
  assert.equal(app.run('initializationError'), null);
});

test('default Firebase app reuse and SDK initialization failure remain safe', () => {
  const env = Object.fromEntries(Object.values(variables).map((name) => [name, 'test-value']));
  const existing = load(env, { getApps: () => [{ name: '[DEFAULT]' }] });
  assert.equal(existing.calls.length, 0);
  assert.equal(existing.run('isFirebaseInitialized'), true);
  const broken = load(env, { getFirestore: () => { throw new Error('SDK initialization failed'); } });
  assert.equal(broken.run('db'), null);
  assert.equal(broken.run('isFirebaseInitialized'), false);
  assert.equal(broken.run('initializationError.message'), 'SDK initialization failed');
});
