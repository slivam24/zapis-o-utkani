import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { KEEP, saveData } from '../scripts/save_data.mjs';

const git = (cwd, ...args) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8' }).trim();

test('větev data drží jen poslední verze, starší údaje v ní nejdou dohledat', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'zapis-data-'));
  try {
    const remote = path.join(root, 'remote.git');
    execFileSync('git', ['init', '-q', '--bare', remote]);
    for (let i = 1; i <= KEEP + 3; i++) {
      // každá úloha začíná z čerstvé kopie, stejně jako na GitHubu
      const dir = path.join(root, `beh${i}`);
      if (i === 1) {
        execFileSync('git', ['init', '-q', '-b', 'data', dir]);
        git(dir, 'remote', 'add', 'origin', remote);
      } else execFileSync('git', ['clone', '-q', '-b', 'data', remote, dir]);
      git(dir, 'config', 'user.name', 'Test');
      git(dir, 'config', 'user.email', 'test@example.com');
      fs.writeFileSync(path.join(dir, 'lok.json'), `hrac${i}`);
      assert.equal(saveData(dir, `verze ${i}`), true);
      assert.equal(saveData(dir, 'beze změny'), false);
    }
    const log = git(remote, 'log', '--format=%s', 'data').split('\n');
    assert.deepEqual(log, [7, 6, 5, 4].map((i) => `verze ${i}`));
    assert.equal(git(remote, 'show', 'data:lok.json'), 'hrac7');
    assert.ok(!git(remote, 'log', '-p', 'data').includes('hrac3'), 'zahozená verze není v historii');
    // obyčejná složka uvnitř jiného repozitáře se odmítne, jinak by se přepsala cizí větev
    const inner = path.join(root, 'beh7', 'slozka');
    fs.mkdirSync(inner);
    assert.throws(() => saveData(inner, 'x'), /není pracovní kopie/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
