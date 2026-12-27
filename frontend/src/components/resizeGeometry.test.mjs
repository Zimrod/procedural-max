import test from 'node:test';
import assert from 'node:assert/strict';
import { resizeGeometry, rotateGeometry } from './resizeGeometry.ts';

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);

for (const angle of [0, Math.PI / 4, Math.PI / 2]) {
  for (const handle of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) {
    test(`${handle} keeps its opposite anchor fixed at rotation ${angle}`, () => {
      const g = {
        handle, width: 200, height: 80, angle, initialScaleX: 2, initialScaleY: 1,
        pixelsPerUnitX: 0.5, pixelsPerUnitY: 0.5, centerOffsetX: 35, centerOffsetY: -20,
      };
      const result = resizeGeometry(g, 15, 10);
      const ratioX = (result.scaleX ?? g.initialScaleX) / g.initialScaleX;
      const ratioY = (result.scaleY ?? g.initialScaleY) / g.initialScaleY;
      const horizontal = handle.includes('e') ? 1 : handle.includes('w') ? -1 : 0;
      const vertical = handle.includes('s') ? 1 : handle.includes('n') ? -1 : 0;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const localTranslationX = (result.x * g.pixelsPerUnitX) * cos + (result.y * g.pixelsPerUnitY) * sin;
      const localTranslationY = -(result.x * g.pixelsPerUnitX) * sin + (result.y * g.pixelsPerUnitY) * cos;
      close(localTranslationX + (g.centerOffsetX - horizontal * g.width / 2) * ratioX, g.centerOffsetX - horizontal * g.width / 2);
      close(localTranslationY + (g.centerOffsetY - vertical * g.height / 2) * ratioY, g.centerOffsetY - vertical * g.height / 2);
      if (!horizontal) assert.equal(result.scaleX, undefined);
      if (!vertical) assert.equal(result.scaleY, undefined);
    });
  }
}

test('resize clamps before crossing the opposite side', () => {
  const result = resizeGeometry({
    handle: 'e', width: 200, height: 80, angle: 0, initialScaleX: 2, initialScaleY: 1,
    pixelsPerUnitX: 1, pixelsPerUnitY: 1, centerOffsetX: 0, centerOffsetY: 0,
  }, -500, 0);
  close(result.scaleX, 0.01);
});

for (const handle of ['nw', 'ne', 'se', 'sw']) {
  test(`${handle} shift-resize preserves proportions and the opposite corner`, () => {
    const g = {
      handle, width: 200, height: 80, angle: Math.PI / 4, initialScaleX: 2, initialScaleY: 0.5,
      pixelsPerUnitX: 0.5, pixelsPerUnitY: 0.5, centerOffsetX: 35, centerOffsetY: -20,
    };
    const result = resizeGeometry(g, 45, 5, true);
    const ratioX = result.scaleX / g.initialScaleX;
    const ratioY = result.scaleY / g.initialScaleY;
    close(ratioX, ratioY);
    const h = handle.includes('e') ? 1 : -1;
    const v = handle.includes('s') ? 1 : -1;
    const cos = Math.cos(g.angle);
    const sin = Math.sin(g.angle);
    const tx = (result.x * g.pixelsPerUnitX) * cos + (result.y * g.pixelsPerUnitY) * sin;
    const ty = -(result.x * g.pixelsPerUnitX) * sin + (result.y * g.pixelsPerUnitY) * cos;
    close(tx + (g.centerOffsetX - h * g.width / 2) * ratioX, g.centerOffsetX - h * g.width / 2);
    close(ty + (g.centerOffsetY - v * g.height / 2) * ratioY, g.centerOffsetY - v * g.height / 2);
  });
}

test('shift on an edge handle leaves the other axis unchanged', () => {
  const g = {
    handle: 'e', width: 200, height: 80, angle: 0, initialScaleX: 2, initialScaleY: 1,
    pixelsPerUnitX: 1, pixelsPerUnitY: 1, centerOffsetX: 0, centerOffsetY: 0,
  };
  assert.deepEqual(resizeGeometry(g, 20, 20, true), resizeGeometry(g, 20, 20));
});

test('proportional resize clamps both scales without changing their ratio', () => {
  const result = resizeGeometry({
    handle: 'se', width: 200, height: 80, angle: 0, initialScaleX: 2, initialScaleY: 0.5,
    pixelsPerUnitX: 1, pixelsPerUnitY: 1, centerOffsetX: 0, centerOffsetY: 0,
  }, -1000, -1000, true);
  close(result.scaleY, 0.01);
  close(result.scaleX / 2, result.scaleY / 0.5);
});

for (const snap of [false, true]) {
  test(`rotation keeps selection center fixed, snap=${snap}`, () => {
    const result = rotateGeometry(30, Math.PI / 3, snap, 60, -40, 0.5, 0.5);
    close(result.rotateDeg, 90);
    const delta = (result.rotateDeg - 30) * Math.PI / 180;
    close(result.x * 0.5 + 60 * Math.cos(delta) - (-40) * Math.sin(delta), 60);
    close(result.y * 0.5 + 60 * Math.sin(delta) + (-40) * Math.cos(delta), -40);
  });
}

test('shift rotation snaps the absolute angle to the nearest 90 degrees', () => {
  close(rotateGeometry(20, Math.PI / 4, false, 0, 0, 1, 1).rotateDeg, 65);
  close(rotateGeometry(20, Math.PI / 4, true, 0, 0, 1, 1).rotateDeg, 90);
  close(rotateGeometry(-20, -Math.PI / 4, true, 0, 0, 1, 1).rotateDeg, -90);
});
