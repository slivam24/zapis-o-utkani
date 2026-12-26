#!/usr/bin/env node
// Uloží výsledek úloh s daty: scripts/competitions.json do hlavní větve a složku data/ do větve „data“.
//
//     node scripts/save_data.mjs "Popis změny"
//
// data/ je samostatná pracovní kopie větve „data“. Ta drží jen poslední verze (KEEP), starší se při každém
// uložení zahodí, aby údaje lidí odebraných ze soupisek nebo z listiny LOK nezůstávaly v historii.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const KEEP = 4;

const git = (cwd, args, opts = {}) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', ...opts }).trim();

/** Zapíše připravené změny. Vrací false, když žádné nejsou. */
function commit(cwd, message) {
  if (!git(cwd, ['diff', '--cached', '--name-only'])) return false;
  git(cwd, ['commit', '-q', '-m', message]);
  return true;
}

/** Uloží soupisky do větve „data“ a nechá v ní jen posledních KEEP verzí. Vrací false, když se nic nezměnilo. */
export function saveData(dir, message) {
  // bez vlastního repozitáře by git vzal nadřazený a přepsal hlavní větev
  if (git(dir, ['rev-parse', '--show-prefix'])) throw new Error(`${dir} není pracovní kopie větve data`);
  git(dir, ['add', '-A']);
  if (!commit(dir, message)) return false;
  let tip = '';
  for (const c of git(dir, ['rev-list', '--reverse', '-n', String(KEEP), 'HEAD']).split('\n')) {
    const [date, text] = git(dir, ['show', '-s', '--format=%aI%n%s', c]).split('\n');
    const env = { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date };
    tip = git(dir, ['commit-tree', `${c}^{tree}`, ...(tip ? ['-p', tip] : []), '-m', text], { env });
  }
  git(dir, ['push', '-q', '--force', 'origin', `${tip}:refs/heads/data`]);
  return true;
}

function main() {
  const message = process.argv[2];
  if (!message) {
    console.error('Chybí popis změny.');
    return 1;
  }
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  git(root, ['add', 'scripts/competitions.json']);
  if (commit(root, message)) {
    git(root, ['pull', '-q', '--rebase', '--autostash']);
    git(root, ['push', '-q']);
    console.log('Uloženo nastavení soutěží.');
  }
  console.log(saveData(path.join(root, 'data'), message) ? 'Uložena data.' : 'Data beze změn.');
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main());
