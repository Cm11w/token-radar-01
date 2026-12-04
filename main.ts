// Token Radar, radar-6: read the sealed snapshot, score every rankable
// pre-token protocol with the model in lib/model.ts, and write the ranked
// board, the dashboard's data, the dashboard itself, the screenshots and
// the dossier the judge reads.
//
//   board.json    the ranked board: rank, implied value, uncertainty band,
//                 the model's own breakdown, and the farm plan per row
//   data.js       the same rows, compact, for the dashboard page (written
//                 beside dashboard/, so it stays out of the dossier text)
//   dashboard/    the static page, plus calibration.js, generated here so
//                 the dossier's text carries the fitted calibration table
//   screenshots/  the board, a detail view, the calibration view and a
//                 filtered view, captured from this entry's own output
//   dossier.json  written last, with the vendored make.fun library: the
//                 scorer rebuilds it from this output and compares bytes
//
// The program is deterministic: two runs write the same bytes. No network,
// no clock, no randomness; every sort breaks ties by slug.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  boardIssue,
  buildRadar,
  calibrationScript,
  dataScript,
  MODEL_SHAPE,
  parseSnapshot,
} from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

/** The scorer's own caps: the text cap shapes the dossier, the rest refuse. */
const TEXT_MAX_BYTES = 65_536;
/** The dashboard's source must fit the dossier text whole, with room for its framing. */
const SOURCE_BUDGET_BYTES = 60_000;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** --name <value> out of the arguments, or the fallback. */
function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  return withEquals === undefined ? fallback : withEquals.slice(name.length + 3);
}

function fail(message: string): never {
  process.stderr.write(`token radar: ${message}\n`);
  process.exit(1);
}

const inputArg = arg('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  process.stderr.write(
    `token radar: no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input\n`,
  );
  process.exit(2);
}
const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const { board, radar, calibration } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue !== null) fail(`the model wrote a board the gate refuses: ${issue}`);

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(out, 'data.js'), dataScript(radar));

/** Copy one directory's regular files into `to`, skipping names that start with a dot. */
function copyFiles(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from).sort()) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
    copied.push(name);
  }
  return copied;
}

const dashboardFiles = copyFiles(join(here, 'dashboard'), join(out, 'dashboard'));
// The calibration table is generated, not shipped: it is the fitted table
// for THIS snapshot, and the dossier text carries it because it lives in
// dashboard/ rather than beside it.
writeFileSync(join(out, 'dashboard', 'calibration.js'), calibrationScript(calibration, MODEL_SHAPE));
dashboardFiles.push('calibration.js');

let sourceBytes = 0;
for (const name of dashboardFiles) {
  sourceBytes += statSync(join(out, 'dashboard', name)).size;
}
if (sourceBytes > SOURCE_BUDGET_BYTES) {
  fail(
    `dashboard source is ${sourceBytes} bytes, over the ${SOURCE_BUDGET_BYTES}-byte budget: the judge would read a partial source`,
  );
}

const shots = copyFiles(join(here, 'screenshots'), join(out, 'screenshots'));
if (shots.length < 3) {
  fail(`screenshots/ holds ${shots.length} image${shots.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view`);
}
if (shots.length > SCREENSHOT_CAPS.max) {
  fail(`screenshots/ holds ${shots.length} images, over the cap of ${SCREENSHOT_CAPS.max}`);
}
for (const name of shots) {
  if (!IMAGE_NAME.test(name)) {
    fail(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters`);
  }
  const size = statSync(join(out, 'screenshots', name)).size;
  if (size > SCREENSHOT_CAPS.max_bytes) {
    fail(`screenshots/${name} is ${size} bytes, over the ${SCREENSHOT_CAPS.max_bytes}-byte cap`);
  }
}

// The dossier is written last: the scorer rebuilds it from this /output and compares bytes.
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: TEXT_MAX_BYTES,
    screenshots: SCREENSHOT_CAPS,
    dashboard: { max_files: 400, max_bytes: 4_194_304 },
  }),
);

process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows scored (${radar.early_size} early, ${calibration.peer_count} traded peers, global multiple ${calibration.global_multiple.toFixed(4)}x)\n` +
    `token radar: wrote ${join(out, 'board.json')}, ${join(out, 'data.js')}, ${join(out, 'dashboard')} (${dashboardFiles.length} files, ${sourceBytes} bytes), ${join(out, 'screenshots')} (${shots.length} images) and ${join(out, 'dossier.json')}\n`,
);
