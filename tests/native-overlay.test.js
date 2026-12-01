const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { transformSync } = require('@babel/core');

// Load the installed native StyleSheet implementation, not react-native-web.
// Only platform density and unused helper imports are isolated from the native runtime.
const nativePath = path.join(path.dirname(require.resolve('react-native/package.json')), 'Libraries/StyleSheet/StyleSheetExports.js');
const nativeCode = transformSync(fs.readFileSync(nativePath, 'utf8'), {
  filename: nativePath, babelrc: false, configFile: false,
  plugins: ['babel-plugin-syntax-hermes-parser', '@babel/plugin-transform-flow-strip-types', '@babel/plugin-transform-modules-commonjs'],
}).code;
const nativeExports = {};
vm.runInNewContext(nativeCode, {
  exports: nativeExports, __DEV__: true,
  require(id) {
    if (id.endsWith('/PixelRatio')) return { default: { roundToNearestPixel: () => 0.5, get: () => 2 } };
    if (id.endsWith('/composeStyles')) return (a, b) => [a, b];
    if (id.endsWith('/flattenStyle')) return (value) => value;
    if (id.endsWith('/ReactNativeStyleAttributes')) return {};
    throw new Error(`Unexpected native dependency: ${id}`);
  },
});
const StyleSheet = nativeExports.default;
const themeSource = fs.readFileSync(path.join(__dirname, '../src/ui/theme.js'), 'utf8').replace(/export const /g, 'const ');
const theme = vm.runInNewContext(themeSource + '\n({ colors, fonts });');
function stylesFor(relative) {
  const source = fs.readFileSync(path.join(__dirname, '..', relative), 'utf8');
  const offset = source.lastIndexOf('const styles = StyleSheet.create(');
  assert.ok(offset >= 0, `Stylesheet missing in ${relative}`);
  return vm.runInNewContext(source.slice(offset) + '\nstyles;', { StyleSheet, ...theme });
}
for (const [file, entries] of [
  ['src/components/game/RoundEndOverlay.js', ['root']],
  ['src/components/PlayingCard.js', ['innerBorder', 'center', 'backBorder']],
  ['src/components/game/Hand.js', ['dim', 'playable']],
]) {
  test(`${file}: native overlays fill their parent instead of entering normal layout`, () => {
    const styles = stylesFor(file);
    for (const entry of entries) {
      assert.equal(styles[entry].position, 'absolute', `${entry} must overlay its parent`);
      for (const edge of ['top', 'right', 'bottom', 'left']) assert.equal(styles[entry][edge], 0, `${entry}.${edge}`);
    }
  });
}
