import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBouquetLeaves,
  buildBouquetTulips,
  clamp,
  easeOutCubic,
  findTulipAtPoint,
  getTulipWorldPos,
  hexToRgb,
  isLightColor,
  shiftHex,
} from './geometry';
import { DEFAULT_CONFIG } from './types';
import { tokenizeCodeLine } from './codeSnippets';

test('buildBouquetTulips respects count bounds and produces distinct heights and tilts', () => {
  const tulips = buildBouquetTulips({ ...DEFAULT_CONFIG, tulipCount: 10 });
  assert.equal(tulips.length, 10);

  const uniqueHeights = new Set(tulips.map((t) => Math.round(t.headY)));
  assert.ok(uniqueHeights.size >= 6, 'tulips should vary organically in height');

  const uniqueTilts = new Set(tulips.map((t) => Math.round(t.tilt * 100)));
  assert.ok(uniqueTilts.size >= 6, 'tulips should fan out with varied tilts');

  const minTulips = buildBouquetTulips({ ...DEFAULT_CONFIG, tulipCount: 1 });
  assert.equal(minTulips.length, 3);

  const maxTulips = buildBouquetTulips({ ...DEFAULT_CONFIG, tulipCount: 25 });
  assert.equal(maxTulips.length, 15);
});

test('buildBouquetLeaves produces balanced left and right arching leaves', () => {
  const leaves = buildBouquetLeaves(10);
  assert.ok(leaves.length >= 6 && leaves.length <= 12);
  const left = leaves.filter((l) => l.side === -1).length;
  const right = leaves.filter((l) => l.side === 1).length;
  assert.ok(Math.abs(left - right) <= 1);
});

test('color helpers handle hex parsing, shading, and lightness detection', () => {
  assert.deepEqual(hexToRgb('#ffffff'), [255, 255, 255]);
  assert.deepEqual(hexToRgb('#000'), [0, 0, 0]);
  assert.equal(isLightColor('#f8f6f2'), true);
  assert.equal(isLightColor('#8c5cc2'), false);
  assert.match(shiftHex('#df4d7b', 0.3), /^rgb\(\d+, \d+, \d+\)$/);
});

test('easing and clamp stay within valid bounds', () => {
  assert.equal(clamp(-5, 0, 10), 0);
  assert.equal(clamp(12, 0, 10), 10);
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.ok(easeOutCubic(0.5) > 0.8);
});

test('findTulipAtPoint locates tulip center accurately', () => {
  const tulips = buildBouquetTulips(DEFAULT_CONFIG);
  const target = tulips[tulips.length - 1];
  const world = getTulipWorldPos(target, 400, 300, 1, 0, 0);
  const hit = findTulipAtPoint(world.x, world.y - 14, tulips, 400, 300, 1, 1, 0, 0);
  assert.ok(hit !== null);
  assert.equal(hit.id, target.id);

  const miss = findTulipAtPoint(10, 10, tulips, 400, 300, 1, 1, 0, 0);
  assert.equal(miss, null);
});

test('syntax highlighter classifies keywords, strings, numbers, and comments', () => {
  const jsTokens = tokenizeCodeLine('const count = 10; // tulips', 'script.js');
  assert.ok(jsTokens.some((t) => t.kind === 'keyword' && t.text === 'const'));
  assert.ok(jsTokens.some((t) => t.kind === 'number' && t.text === '10'));
  assert.ok(jsTokens.some((t) => t.kind === 'comment'));

  const htmlTokens = tokenizeCodeLine('<button id="bloom-btn">Bloom</button>', 'index.html');
  assert.ok(htmlTokens.some((t) => t.kind === 'tag'));
  assert.ok(htmlTokens.some((t) => t.kind === 'attr' && t.text === 'id'));
  assert.ok(htmlTokens.some((t) => t.kind === 'string' && t.text === '"bloom-btn"'));
});
