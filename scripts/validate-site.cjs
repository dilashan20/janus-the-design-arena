const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = process.cwd();
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const exists = file => fs.existsSync(path.join(root, file));

const jsFiles = ['script.js', 'janus-feature-suite.js', 'ux-enhancements.js', 'janus-sw.js'];
for (const file of jsFiles) {
  new vm.Script(read(file), { filename: file });
  console.log('PASS JavaScript syntax:', file);
}

const html = read('index.html');
const inlineScripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map(match => match[1].trim())
  .filter(Boolean);
inlineScripts.forEach((source, index) => {
  new vm.Script(source, { filename: 'index.html:inline-script-' + (index + 1) });
});
console.log('PASS inline JavaScript syntax:', inlineScripts.length, 'script(s)');

const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]);
const seen = new Set();
const duplicates = new Set();
for (const id of ids) {
  if (seen.has(id)) duplicates.add(id);
  seen.add(id);
}
assert.deepEqual([...duplicates], [], 'Duplicate HTML IDs found');

const missingAnchors = [...new Set(
  [...html.matchAll(/href=["']#([^"']+)["']/g)]
    .map(match => match[1])
    .filter(id => !seen.has(id))
)];
assert.deepEqual(missingAnchors, [], 'Broken in-page links found');

const formTags = [...html.matchAll(/<\/?form\b[^>]*>/gi)].map(match => match[0]);
let formDepth = 0;
for (const tag of formTags) {
  if (/^<form\b/i.test(tag)) {
    formDepth++;
    assert.equal(formDepth, 1, 'Nested HTML forms are invalid');
  } else {
    formDepth--;
    assert.equal(formDepth, 0, 'Unexpected closing form tag');
  }
}
assert.equal(formDepth, 0, 'Unclosed HTML form found');
console.log('PASS HTML IDs, anchors and form structure');

const localRefs = [...html.matchAll(/(?:src|href)=["']([^"'#]+)["']/g)]
  .map(match => match[1].split('?')[0])
  .filter(ref => !/^(?:https?:|data:|blob:|mailto:|tel:|javascript:)/i.test(ref));
for (const ref of new Set(localRefs)) {
  assert.ok(exists(ref), 'Missing local HTML asset: ' + ref);
}

const serviceWorker = read('janus-sw.js');
const coreMatch = serviceWorker.match(/const CORE_ASSETS\s*=\s*\[([\s\S]*?)\];/);
assert.ok(coreMatch, 'Service worker CORE_ASSETS list is missing');
const coreAssets = [...coreMatch[1].matchAll(/['"]([^'"]+)['"]/g)]
  .map(match => match[1])
  .filter(asset => asset !== './');
for (const asset of coreAssets) {
  const relative = asset.replace(/^\.\//, '');
  assert.ok(exists(relative), 'Missing service worker cache asset: ' + asset);
}
assert.ok(!/janus-chat|janusChat/i.test(html), 'Chat UI reference remains in index.html');
assert.ok(!/janus-chat|janusChat/i.test(serviceWorker), 'Removed chat asset remains in service worker cache');
JSON.parse(read('manifest.webmanifest'));
console.log('PASS local assets, PWA cache list, chat removal and web manifest');
console.log('JANUS static smoke checks completed successfully.');
