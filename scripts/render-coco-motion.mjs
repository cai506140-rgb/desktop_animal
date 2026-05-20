import { mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const entry = resolve(root, 'remotion', 'index.ts');
const publicDir = resolve(root, 'assets', 'coco-pet');
const outputDir = resolve(publicDir, 'motion');
const remotionCli = resolve(root, 'node_modules', '@remotion', 'cli', 'remotion-cli.js');

const actions = [
  ['CocoIdle', 'idle.webm'],
  ['CocoHover', 'hover.webm'],
  ['CocoPet', 'pet.webm'],
  ['CocoHappy', 'happy.webm'],
  ['CocoJump', 'jump.webm'],
  ['CocoStretch', 'stretch.webm'],
  ['CocoSleepy', 'sleepy.webm'],
  ['CocoDragging', 'dragging.webm'],
  ['CocoDrop', 'drop.webm'],
  ['CocoRoll', 'roll.webm'],
  ['CocoFocus', 'focus.webm'],
  ['CocoPlay', 'play.webm'],
];

mkdirSync(outputDir, { recursive: true });

for (const [compositionId, fileName] of actions) {
  const out = resolve(outputDir, fileName);
  rmSync(out, { force: true });

  const result = spawnSync(
    process.execPath,
    [
      remotionCli,
      'render',
      entry,
      compositionId,
      out,
      '--public-dir',
      publicDir,
      '--codec',
      'vp9',
      '--image-format',
      'png',
      '--pixel-format',
      'yuva420p',
      '--concurrency',
      '1',
      '--overwrite',
    ],
    {
      cwd: root,
      stdio: 'inherit',
    },
  );

  if (result.error) {
    console.error(result.error);
  }

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}
