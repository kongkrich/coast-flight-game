// Coast Flight, handed in.
//
// The game itself is the game/ folder: plain files a desktop browser opens and
// plays, with no build step, no library and nothing fetched over the network.
// This file is the entrypoint the grader runs. It copies game/ and screenshots/
// into the output folder and writes dossier.json beside them, the summary a
// judge reads.
//
// The dossier comes from the kit's own library, imported from
// vendor/makefun-game.ts, so the bytes written here are the bytes the scorer
// builds for itself and compares against.
//
// Away from the grader's container, MAKEFUN_OUTPUT_DIR takes the place of
// /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node --experimental-strip-types main.ts

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath as folderOf } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
} from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

/** This file's own folder: the repository root, where game/ and screenshots/ sit. */
const repoFolder = folderOf(new URL('.', import.meta.url));

/** Where the entry is assembled. The grader has /output; a local run names it. */
const outputFolder = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The caps the scorer applies, so a run here refuses what the scorer refuses. */
const TEXT_BYTE_LIMIT = 163_840;
const SHOT_COUNT_LIMIT = 4;
const SHOT_BYTE_LIMIT = 262_144;
const TREE_ENTRY_LIMIT = 993;
const TREE_BYTE_LIMIT = 50_331_648;
const TREE_PATH_BYTE_LIMIT = 1_000;

/** What the program exits with when the library refuses the entry. */
const REFUSED_EXIT = 1;

const limits: DossierCaps = {
  text_max_bytes: TEXT_BYTE_LIMIT,
  screenshots: { max: SHOT_COUNT_LIMIT, max_bytes: SHOT_BYTE_LIMIT },
  game_max_files: TREE_ENTRY_LIMIT,
  game_max_bytes: TREE_BYTE_LIMIT,
  game_path_max_bytes: TREE_PATH_BYTE_LIMIT,
};

/** A number the way a person reads it: thousands apart by commas. */
function grouped(value: number): string {
  return value.toLocaleString('en-US');
}

/** `read`, or undefined when it throws: every optional read here may fail. */
function quietly<T>(read: () => T): T | undefined {
  try { // a read that fails is a fact about the entry, not a crash
    return read();
  } catch (problem) {
    return undefined;
  }
}

/** What `target` is on disk, or undefined when it cannot be looked at. */
function statOf(target: string): fs.Stats | undefined {
  return quietly(() => fs.lstatSync(target));
}

/** Whether `target` names a folder; a link to one does not count. */
function isDirectory(target: string): boolean {
  return statOf(target)?.isDirectory() === true;
}

/** The names in `folder`, or undefined when it cannot be read. */
function readNames(folder: string): fs.Dirent[] | undefined {
  return quietly(() => fs.readdirSync(folder, { withFileTypes: true }));
}

/** What one entry of the tree is: a folder, a plain file, or something odd. */
type EntryKind = 'folder' | 'file' | 'odd';

/** How the library reads an entry: a folder, a plain file, or a link it refuses. */
function kindOf(entry: fs.Stats): EntryKind {
  if (entry.isDirectory()) return 'folder';
  if (entry.isFile()) return 'file';
  return 'odd';
}

/** One file under game/: where it sits in the tree and how many bytes it weighs. */
interface GameFile {
  readonly path: string;
  readonly bytes: number;
}

/** Everything under game/: its files, its folders and the totals. */
interface GameTree {
  readonly files: GameFile[];
  readonly folders: string[];
  readonly oddities: string[];
  readonly seen: number;
  readonly bytes: number;
}

/** Walk game/ the way the library walks it: every entry counted, every file's bytes summed. */
function walkGame(folder: string): GameTree {
  const gameFiles: GameFile[] = [];
  const gameFolders: string[] = [];
  const oddities: string[] = [];
  let seen = 0;
  let bytes = 0;
  const pending: string[] = [''];
  while (pending.length > 0) {
    const below = pending.pop()!;
    const names = readNames(below === '' ? folder : path.join(folder, below));
    if (names !== undefined) {
      for (const name of names) {
        const where = below === '' ? name.name : `${below}/${name.name}`;
        seen += 1;
        const stat = statOf(path.join(folder, where));
        const kind = stat === undefined ? 'gone' : kindOf(stat);
        if (kind === 'folder') {
          gameFolders.push(where);
          pending.push(where);
        } else if (kind === 'file') {
          gameFiles.push({ path: where, bytes: stat!.size });
          bytes += stat!.size;
        } else if (kind === 'odd') {
          oddities.push(where);
        }
        // a 'gone' entry changed under us; it is left out of the census
      }
    }
  }
  return { files: gameFiles, folders: gameFolders, oddities, seen, bytes };
}

/** The three folders under game/ holding the most entries, named for a refusal. */
function busiestFolders(tree: GameTree): string {
  const tally = new Map<string, number>();
  for (const file of tree.files) {
    const top = file.path.split('/')[0]!;
    tally.set(top, (tally.get(top) ?? 0) + 1);
  }
  return [...tally.entries()]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, 3)
    .map(([top, count]) => `game/${top}/ (${grouped(count)})`)
    .join('; ');
}

/** Why the game folder would be refused, one line each. */
function gameReasons(dir: string, caps: DossierCaps): string[] {
  const reasons: string[] = [];
  const folder = path.join(dir, 'game');
  if (!isDirectory(folder)) {
    reasons.push('dossier: there is no game/ folder to read - the game is a folder of static files with its index.html at the top');
    return reasons;
  }
  const tree = walkGame(folder);
  const pathCap = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  const entryCap = caps.game_max_files ?? Infinity;
  const byteCap = caps.game_max_bytes ?? Infinity;

  const overlong = tree.files.filter((file) => Buffer.byteLength(file.path) > pathCap);
  for (const file of overlong.slice(0, 5)) {
    const size = Buffer.byteLength(file.path);
    reasons.push(`dossier cap: game/${file.path} is a path of ${grouped(size)} bytes (max ${grouped(pathCap)})`);
  }
  if (overlong.length > 5) {
    reasons.push(`dossier cap: and ${grouped(overlong.length - 5)} more paths under game/ past ${grouped(pathCap)} bytes`);
  }

  for (const odd of tree.oddities) {
    reasons.push(`dossier: game/${odd} is a link or a special file - game/ holds plain files and folders only`);
  }

  if (tree.seen > entryCap) {
    const busiest = busiestFolders(tree);
    reasons.push(`dossier cap: game/ holds ${grouped(tree.seen)} files and directories (max ${grouped(entryCap)})${busiest === '' ? '' : `; the most in ${busiest}`}`);
  }

  if (tree.bytes > byteCap) {
    const heavy = [...tree.files]
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 3)
      .map((file) => `game/${file.path} (${grouped(file.bytes)} bytes)`);
    reasons.push(`dossier cap: game/ weighs ${grouped(tree.bytes)} bytes of files (max ${grouped(byteCap)}); the largest: ${heavy.join(', ')}`);
  }

  const page = tree.files.find((file) => file.path === 'index.html');
  if (tree.folders.includes('index.html')) {
    reasons.push('dossier: game/index.html is a folder, not the page');
  } else if (page === undefined) {
    reasons.push('dossier: game/index.html is missing - the page a browser opens belongs at the top of game/');
  } else if (page.bytes > INDEX_HTML_MAX_BYTES) {
    reasons.push(`dossier cap: game/index.html runs to ${grouped(page.bytes)} bytes (max ${grouped(INDEX_HTML_MAX_BYTES)})`);
  }
  return reasons;
}

/** Whether `file` opens with the bytes of a PNG or of a JPEG. */
function looksLikeAnImage(file: string): boolean {
  const whole = quietly(() => fs.readFileSync(file));
  if (whole === undefined) return false;
  const head = whole.subarray(0, 8);
  const png = head.length >= 8 && head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  const jpeg = head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  return png || jpeg;
}

/** Why the screenshots folder would be refused, one line each. */
function screenshotReasons(dir: string, caps: DossierCaps): string[] {
  const reasons: string[] = [];
  const folder = path.join(dir, 'screenshots');
  if (!isDirectory(folder)) {
    reasons.push('dossier: there is no screenshots/ folder to read - it holds the PNG or JPEG renders, the first by name the cover');
    return reasons;
  }
  const countCap = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const byteCap = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  const names = readNames(folder);
  if (names === undefined) {
    reasons.push('dossier: screenshots/ cannot be read');
    return reasons;
  }
  const shown = names
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  if (shown.length === 0) {
    reasons.push('dossier: screenshots/ holds no image at all - the first one by name is the cover');
  }
  if (shown.length > countCap) {
    reasons.push(`dossier cap: screenshots/ holds ${grouped(shown.length)} files (max ${grouped(countCap)}): ${shown.join(', ')}`);
  }
  for (const name of shown) {
    const file = path.join(folder, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      reasons.push(`dossier: screenshots/${name} - a name may hold letters, digits and . _ - only, 1 to 128 characters, and may not open with . or -`);
    }
    const size = statOf(file)?.size ?? 0;
    if (size > byteCap) {
      reasons.push(`dossier cap: screenshots/${name} comes to ${grouped(size)} bytes (max ${grouped(byteCap)})`);
    }
    if (!looksLikeAnImage(file)) {
      reasons.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG - the folder takes images only, so keep a file such as shots.json beside it`);
    }
  }
  return reasons;
}

/** What to print when the library refuses the entry: every reason found, then its own words. */
function refusalReport(dir: string, caps: DossierCaps, failure: Error): string {
  const reasons = quietly(() => [...gameReasons(dir, caps), ...screenshotReasons(dir, caps)]) ?? [];
  if (reasons.length === 0) {
    return `main.ts wrote no dossier.json: ${failure.message}`;
  }
  const count = reasons.length;
  const headline = `main.ts wrote no dossier.json: the kit's library refuses this entry (${grouped(count)} reason${count === 1 ? '' : 's'}):`;
  const listed = reasons.map((reason) => `  ${reason}`).join('\n');
  const closing = `the library stopped at the first refusal it met: ${failure.message}`;
  return `${headline}\n${listed}\n${closing}`;
}

/** Copy the game and its screenshots into the folder the grader reads. */
function stageEntry(): void {
  fs.mkdirSync(outputFolder, { recursive: true });
  fs.cpSync(path.join(repoFolder, 'game'), path.join(outputFolder, 'game'), { recursive: true });
  const shots = path.join(repoFolder, 'screenshots');
  fs.mkdirSync(path.join(outputFolder, 'screenshots'), { recursive: true });
  if (fs.existsSync(shots)) fs.cpSync(shots, path.join(outputFolder, 'screenshots'), { recursive: true });
}

/** Write the dossier the judge reads; a refusal is reported, not thrown. */
function writeDossier(): void {
  try { // the library hands back the bytes or refuses the entry
    fs.writeFileSync(path.join(outputFolder, 'dossier.json'), buildDossier(outputFolder, limits));
  } catch (failure) {
    if (!(failure instanceof DossierError)) throw failure;
    console.error(refusalReport(outputFolder, limits, failure));
    process.exitCode = REFUSED_EXIT;
  }
}

stageEntry();
writeDossier();
