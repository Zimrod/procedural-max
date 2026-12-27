import test from 'node:test';
import assert from 'node:assert/strict';
import { WIDGET_TAXONOMY } from '../../core/taxonomy/widgetTaxonomy.ts';
import { getManagedEditorPropKeys, getWidgetDefinition, supportsSharedTransform } from '../../core/widgetRegistry.ts';
import { getTransformKeyframes, resolveTransform, writeTransformKeyframes } from './transformRuntime.ts';
import { resolveWidgetRenderProps } from './widgetRenderProps.ts';
import { resolveSharedTransform, resolveWidgetRenderProps as resolveBackendWidgetProps } from '../../../../backend/src/scene/animation/sharedTransform.ts';

const widgets = [
  ...Object.keys(WIDGET_TAXONOMY.TEXT_TYPOGRAPHY.types),
  ...Object.keys(WIDGET_TAXONOMY.DATA_REPORTING.types),
];

for (const widget of widgets) {
  test(`${widget} uses the shared transform and resolves sparse channels`, () => {
    const definition = getWidgetDefinition(widget);
    assert.equal(supportsSharedTransform(widget), true);
    assert.equal(definition.animation.transform.keyframesKey, 'transformKeyframes');
    assert.ok(getManagedEditorPropKeys(definition).includes('transformKeyframes'));
    const props = {
      x: 3,
      transformKeyframes: [{ frame: 10, x: 10 }, { frame: 20, x: 30 }, { frame: 15, opacity: 0.4 }],
    };
    const actual = resolveTransform(widget, props, 15, 1920, 1080);
    assert.equal(actual.x, 20);
    assert.equal(actual.opacity, 0.4);
    assert.equal(actual.scaleX, 1);
    assert.deepEqual(resolveSharedTransform(widget, props, 15), actual);
  });
}

test('legacy bar channels remain readable and migrate when edited', () => {
  const props = {
    barColorKeyframes: [{ frame: 0, colors: ['#ff0000'] }],
    barTransformKeyframes: [{ frame: 0, x: 0, scaleX: 1 }, { frame: 30, x: 60, scaleX: 2 }],
    transformKeyframes: [{ frame: 15, opacity: 0.5 }],
  };
  assert.equal(resolveTransform('BAR_CHART', props, 15, 1920, 1080).x, 30);
  assert.deepEqual(resolveSharedTransform('BAR_CHART', props, 15), resolveTransform('BAR_CHART', props, 15, 1920, 1080));
  const frames = getTransformKeyframes('BAR_CHART', props);
  assert.deepEqual(frames, [
    { frame: 0, x: 0, scaleX: 1 },
    { frame: 15, opacity: 0.5 },
    { frame: 30, x: 60, scaleX: 2 },
  ]);
  const migrated = writeTransformKeyframes('BAR_CHART', props, frames);
  assert.equal(migrated.barTransformKeyframes, undefined);
  assert.equal(migrated.legacyChartLabels, true);
  assert.deepEqual(migrated.barColorKeyframes, props.barColorKeyframes);
  assert.deepEqual(resolveTransform('BAR_CHART', migrated, 15, 1920, 1080), resolveTransform('BAR_CHART', props, 15, 1920, 1080));
});

test('legacy bar colors resolve outside the widget at absolute frames', () => {
  const props = { barColors: ['#000000'], barColorKeyframes: [{ frame: 10, colors: ['#ff0000'] }] };
  const transform = resolveTransform('BAR_CHART', {}, 20, 1920, 1080);
  assert.deepEqual(resolveWidgetRenderProps('BAR_CHART', props, 20, transform).barColors, ['#ff0000']);
  const animated = { barColors: ['#000000'], barColorKeyframes: [{ frame: 10, colors: ['#ff0000'] }, { frame: 30, colors: ['#0000ff'] }] };
  for (const frame of [0, 10, 20, 30, 40]) {
    assert.deepEqual(resolveWidgetRenderProps('BAR_CHART', animated, frame, transform), resolveBackendWidgetProps('BAR_CHART', animated, frame, transform));
  }
});
