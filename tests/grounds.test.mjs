import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { TOP_DIVISION } from '../js/engine/season.js';
import { divisionName, groundFor } from '../js/theme/football.js';

test('every division has a home ground', () => {
  const divisions = Array.from({ length: TOP_DIVISION }, (_, index) => index + 1);
  const missing = divisions.filter((division) => !existsSync(new URL(`../${groundFor(division)}`, import.meta.url)));
  assert.deepEqual(missing.map(divisionName), []);
});
