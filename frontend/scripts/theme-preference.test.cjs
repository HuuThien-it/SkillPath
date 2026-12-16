const {test} = require('node:test');
const assert = require('node:assert/strict');
const {THEME_STORAGE_KEY, normalizeTheme, resolveTheme, readTheme, persistTheme} = require('../src/app/shared/theme/theme-preference.ts');
test('default remains Light; invalid storage cannot select arbitrary attributes', () => {
  for (const input of [null, undefined, '', 'DARK', {}, 'dark\" onclick=\"x']) assert.equal(normalizeTheme(input), 'light');
  for (const input of ['light','dark','system']) assert.equal(normalizeTheme(input), input);
});
test('explicit Light and Dark ignore OS preference', () => {
  for (const os of [false,true]) { assert.equal(resolveTheme('light',os),'light'); assert.equal(resolveTheme('dark',os),'dark'); }
});
test('System follows OS in both directions', () => {
  assert.equal(resolveTheme('system',true),'dark'); assert.equal(resolveTheme('system',false),'light');
});
test('preference persists using only its dedicated key', () => {
  const values = new Map([['skillpath.session','untouched']]);
  const storage = {getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  for (const choice of ['dark','system','light']) { assert.equal(persistTheme(storage,choice),true); assert.equal(readTheme(storage),choice); }
  assert.equal(values.get('skillpath.session'),'untouched'); assert.equal(values.get(THEME_STORAGE_KEY),'light');
});
test('blocked or unavailable storage is safe', () => {
  const blocked={getItem(){throw new Error('blocked')},setItem(){throw new Error('blocked')}};
  assert.equal(readTheme(blocked),'light'); assert.equal(readTheme(null),'light');
  assert.equal(persistTheme(blocked,'dark'),false); assert.equal(persistTheme(null,'dark'),false);
});
