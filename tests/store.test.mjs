import test from 'node:test';
import assert from 'node:assert/strict';
import * as store from '../js/store.js';

/** Úložiště prohlížeče v paměti; full = nic dalšího se nevejde. */
function storage({ full = false } = {}) {
  const m = new Map();
  globalThis.localStorage = {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => {
      if (full) throw new Error('QuotaExceededError');
      m.set(k, v);
    },
    removeItem: (k) => m.delete(k),
  };
  return m;
}

test('archiv: stejný zápas se nahradí, smaže se jen vybraný', () => {
  storage();
  store.archiveMatch({ id: 'a', notes: '1' });
  store.archiveMatch({ id: 'b' });
  store.archiveMatch({ id: 'a', notes: '2' });
  assert.deepEqual(store.loadArchive().map((m) => [m.id, m.notes, m.status]), [['a', '2', 'done'], ['b', undefined, 'done']]);
  store.deleteFromArchive('a');
  assert.deepEqual(store.loadArchive().map((m) => m.id), ['b']);
});

test('plné úložiště se ohlásí, poškozená data nespadnou', () => {
  storage({ full: true });
  assert.equal(store.saveDraft({ id: 'a' }), false);
  assert.equal(store.archiveMatch({ id: 'a' }), false);
  assert.equal(store.writeSnapshot(store.readSnapshot()), false);
  storage().set('zapis.archive.v1', '{poškozené');
  assert.deepEqual(store.loadArchive(), []);
});

test('snímek profilu: co se zapíše, to se přečte', () => {
  storage();
  store.saveUserComp({ id: 't1', name: 'Vlastní', teams: [] });
  store.rememberReferee('Jan Novák');
  store.rememberVenue('A', 'Sokolovna');
  const snap = store.readSnapshot();
  storage();
  assert.equal(store.writeSnapshot(snap), true);
  assert.deepEqual(store.readSnapshot(), snap);
});
