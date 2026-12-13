import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AURORA_PALETTES,
  DEFAULT_AURORA_SETTINGS,
  clampIntensity,
  computeAuroraLayerStyle,
  getActiveIntensity,
  normalizeAuroraSettings,
  updateIntensityForTheme,
} from './auroraConfig';

test('clampIntensity bounds values safely between 0 and 100', () => {
  assert.equal(clampIntensity(-25), 0);
  assert.equal(clampIntensity(0), 0);
  assert.equal(clampIntensity(64.6), 65);
  assert.equal(clampIntensity(150), 100);
  assert.equal(clampIntensity(Number.NaN, 55), 55);
});

test('normalizeAuroraSettings recovers from invalid or partial persisted values', () => {
  assert.deepEqual(normalizeAuroraSettings(null), DEFAULT_AURORA_SETTINGS);
  assert.deepEqual(normalizeAuroraSettings('bad'), DEFAULT_AURORA_SETTINGS);

  const partial = normalizeAuroraSettings({
    enabled: false,
    preset: 'solar',
    darkIntensity: 120,
    lightIntensity: -10,
    motionSpeed: 'unknown',
  });

  assert.equal(partial.enabled, false);
  assert.equal(partial.preset, 'solar');
  assert.equal(partial.darkIntensity, 100);
  assert.equal(partial.lightIntensity, 0);
  assert.equal(partial.motionSpeed, DEFAULT_AURORA_SETTINGS.motionSpeed);
});

test('updateIntensityForTheme updates dark and light intensities independently', () => {
  const base = { ...DEFAULT_AURORA_SETTINGS, darkIntensity: 70, lightIntensity: 50 };
  const afterLight = updateIntensityForTheme(base, 'light', 88);
  assert.equal(afterLight.lightIntensity, 88);
  assert.equal(afterLight.darkIntensity, 70);
  assert.equal(getActiveIntensity(afterLight, 'light'), 88);
  assert.equal(getActiveIntensity(afterLight, 'dark'), 70);

  const afterDark = updateIntensityForTheme(afterLight, 'dark', 42);
  assert.equal(afterDark.darkIntensity, 42);
  assert.equal(afterDark.lightIntensity, 88);
});

test('computeAuroraLayerStyle differentiates dark vs light themes and respects disabled/still modes', () => {
  const darkStyle = computeAuroraLayerStyle(
    { ...DEFAULT_AURORA_SETTINGS, preset: 'northern', darkIntensity: 80, lightIntensity: 40 },
    'dark'
  );
  const lightStyle = computeAuroraLayerStyle(
    { ...DEFAULT_AURORA_SETTINGS, preset: 'northern', darkIntensity: 80, lightIntensity: 40 },
    'light'
  );

  assert.equal(darkStyle.palette.canvasBase, AURORA_PALETTES.northern.dark.canvasBase);
  assert.equal(lightStyle.palette.canvasBase, AURORA_PALETTES.northern.light.canvasBase);
  assert.equal(darkStyle.blendMode, 'screen');
  assert.equal(lightStyle.blendMode, 'normal');
  assert.ok(darkStyle.ribbonOpacity > lightStyle.ribbonOpacity);
  assert.equal(darkStyle.isAnimated, true);
  assert.equal(lightStyle.isAnimated, true);

  const disabledStyle = computeAuroraLayerStyle(
    { ...DEFAULT_AURORA_SETTINGS, enabled: false },
    'light'
  );
  assert.equal(disabledStyle.ribbonOpacity, 0);
  assert.equal(disabledStyle.bloomOpacity, 0);
  assert.equal(disabledStyle.isAnimated, false);

  const stillStyle = computeAuroraLayerStyle(
    { ...DEFAULT_AURORA_SETTINGS, motionSpeed: 'still', lightIntensity: 75 },
    'light'
  );
  assert.equal(stillStyle.isAnimated, false);
  assert.ok(stillStyle.ribbonOpacity > 0);
});
