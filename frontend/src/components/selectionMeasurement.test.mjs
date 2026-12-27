import test from 'node:test';
import assert from 'node:assert/strict';
import { hasExternalMutations, retainUnchangedBounds } from './selectionMeasurement.ts';

test('unchanged measurements retain the previous state object', () => {
  const bounds = { left: 10, top: 20, width: 200, height: 100, angle: 30 };
  assert.equal(retainUnchangedBounds(bounds, { ...bounds }), bounds);
  assert.equal(retainUnchangedBounds(null, null), null);
  for (const key of ['left', 'top', 'width', 'height', 'angle']) {
    const next = { ...bounds, [key]: bounds[key] + 1 };
    assert.equal(retainUnchangedBounds(bounds, next), next);
  }
  assert.equal(retainUnchangedBounds(bounds, null), null);
  assert.equal(retainUnchangedBounds(null, bounds), bounds);
});

test('overlay mutations are ignored while player mutations still trigger measurement', () => {
  const overlay = { nodeType: 1, closest: () => ({}) };
  const player = { nodeType: 1, closest: () => null };
  const overlayText = { nodeType: 3, parentElement: overlay };
  assert.equal(hasExternalMutations([{ target: overlay }, { target: overlayText }]), false);
  assert.equal(hasExternalMutations([{ target: overlay }, { target: player }]), true);
  assert.equal(hasExternalMutations([{ target: player }]), true);
});
