const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { JSDOM, ResourceLoader, VirtualConsole } = require('jsdom');

const sourceHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const historyKey = 'etikettenGenerator.v2.1.1.printHistory';

async function openApplication(html = sourceHtml, options = {}) {
    const errors = [];
    const requests = [];
    const virtualConsole = new VirtualConsole();
    virtualConsole.on('jsdomError', (error) => errors.push(error));
    class NoNetwork extends ResourceLoader {
        fetch(url) {
            requests.push(url);
            return null;
        }
    }
    const dom = new JSDOM(html, {
        url: 'https://labels.example.test/',
        runScripts: 'dangerously',
        resources: new NoNetwork(),
        pretendToBeVisual: true,
        virtualConsole,
        beforeParse(window) {
            window.matchMedia = () => ({ matches: false });
            window.requestAnimationFrame = (callback) => { callback(0); return 0; };
            window.confirm = () => true;
            window.print = () => { window.printCalls = (window.printCalls || 0) + 1; };
            if (options.history) window.localStorage.setItem(historyKey, JSON.stringify(options.history));
            if (options.noStorage) {
                Object.defineProperty(window, 'localStorage', {
                    get() { throw new window.DOMException('Storage unavailable', 'SecurityError'); }
                });
            }
        }
    });
    await new Promise((resolve) => dom.window.addEventListener('load', resolve, { once: true }));
    assert.deepEqual(errors.map((error) => error.message), [], 'application scripts should run without errors');
    return { dom, window: dom.window, document: dom.window.document, requests, errors };
}

function label(text, extra = {}) {
    return {
        l1p1: text, l1p2: '', l2: '', c1: '#ffffff', c2: '#ffffff',
        length: 'manual', department: 'neutral', arrow: '', ...extra
    };
}

function exportCurrent(window) {
    let file;
    window.downloadHtmlFile = (filename, html) => { file = { filename, html }; };
    window.document.getElementById('saveHistoryButton').click();
    assert.ok(file, 'saving should produce a standalone HTML file');
    return file;
}

function payloadFrom(html) {
    const dom = new JSDOM(html);
    try {
        return JSON.parse(dom.window.document.getElementById('etikettenSavedState').textContent);
    } finally {
        dom.window.close();
    }
}

test('starts empty, uses no network resources, and switches between 3 and 5 labels', async (t) => {
    const app = await openApplication();
    t.after(() => app.dom.window.close());
    assert.deepEqual(app.requests, []);
    assert.equal(app.document.querySelectorAll('[src], link[href]').length, 0);
    assert.ok(!app.document.getElementById('applicationStyles').textContent.includes('@import'));
    assert.equal(app.window.getActiveLabelCount(), 3);
    for (let i = 1; i <= 5; i++) assert.equal(app.document.getElementById(`l1p1_${i}`).value, '');
    const field = app.document.getElementById('l1p1_1');
    field.value = 'Live input sample';
    field.dispatchEvent(new app.window.Event('input', { bubbles: true }));
    assert.equal(app.document.querySelector('#label_1 .l1p1').textContent, 'Live input sample');
    app.document.getElementById('formatToggle').click();
    assert.equal(app.window.getActiveLabelCount(), 5);
    app.document.getElementById('offsetToggle').click();
    assert.ok(app.document.body.classList.contains('offset-disabled'));
    let copied = '';
    Object.defineProperty(app.window.navigator, 'clipboard', {
        value: { writeText: async (text) => { copied = text; } }
    });
    app.document.querySelector('[data-copy-symbol="⬆"]').click();
    await Promise.resolve();
    assert.equal(copied, '⬆');
});

test('HTML save excludes real history DOM, hidden labels, and unrelated DOM content', async (t) => {
    const oldText = 'OLD-HISTORY-PRIVATE-FIXTURE';
    const hiddenText = 'HIDDEN-LABEL-PRIVATE-FIXTURE';
    const unrelatedText = 'UNRELATED-DOM-PRIVATE-FIXTURE';
    const oldEntry = {
        id: 'old-entry', printedAt: '2026-01-01T10:00:00Z', activeCount: 3,
        compactLabels: false, offsetEnabled: true, labels: [label(oldText)]
    };
    const app = await openApplication(sourceHtml, { history: [oldEntry] });
    t.after(() => app.dom.window.close());
    app.document.getElementById('loadHistoryButton').click();
    assert.equal(app.document.getElementById('l1p1_1').value, oldText);
    app.window.setLabelData(1, label('Current public sample'));
    app.window.setLabelData(4, label(hiddenText));
    const unrelated = app.document.createElement('aside');
    unrelated.textContent = unrelatedText;
    app.document.body.appendChild(unrelated);
    assert.ok(app.document.getElementById('historySelect').textContent.includes(oldText));
    const file = exportCurrent(app.window);
    for (const text of [oldText, hiddenText, unrelatedText]) assert.ok(!file.html.includes(text), text);
    assert.ok(file.html.includes('Current public sample'));
    const payload = payloadFrom(file.html);
    assert.equal(payload.current.labels.length, 3);
    assert.ok(!('history' in payload));
    assert.ok(app.window.localStorage.getItem(historyKey).includes(oldText), 'local history stays local');

    const reopened = await openApplication(file.html);
    t.after(() => reopened.dom.window.close());
    assert.equal(reopened.document.getElementById('l1p1_1').value, 'Current public sample');
    assert.equal(reopened.document.getElementById('l1p1_4').value, '');
    assert.equal(reopened.window.readPrintHistory().length, 0);
    reopened.window.setLabelData(1, label('Replacement sample'));
    const secondFile = exportCurrent(reopened.window);
    assert.ok(!secondFile.html.includes('Current public sample'), 're-export must replace the prior payload');
    assert.ok(secondFile.html.includes('Replacement sample'));
});

test('round-trips all five active labels, custom colors, arrows and layout settings', async (t) => {
    const app = await openApplication();
    t.after(() => app.dom.window.close());
    app.window.toggleCompactLabels();
    app.window.toggleWidthOffset();
    app.window.setLabelData(5, label('Fifth active sample', {
        l1p2: 'suffix', l2: 'second line', c1: '#123456', c2: '#abcdef', arrow: 'up', department: 'video'
    }));
    const file = exportCurrent(app.window);
    assert.equal(payloadFrom(file.html).current.labels.length, 5);
    const reopened = await openApplication(file.html);
    t.after(() => reopened.dom.window.close());
    assert.equal(reopened.window.getActiveLabelCount(), 5);
    assert.ok(reopened.document.body.classList.contains('offset-disabled'));
    assert.equal(reopened.document.getElementById('l1p1_5').value, 'Fifth active sample');
    assert.equal(reopened.document.getElementById('l2_5').value, 'second line');
    assert.equal(reopened.window.getColorControlValue(5, '1'), '#123456');
    assert.equal(reopened.window.getColorControlValue(5, '2'), '#abcdef');
    assert.equal(reopened.document.getElementById('arrow_5').value, 'up');
    assert.equal(reopened.document.getElementById('department_5').value, 'video');
});

test('exports only supported state fields, ignoring accidental history properties', async (t) => {
    const app = await openApplication();
    t.after(() => app.dom.window.close());
    const secret = 'UNEXPECTED-HISTORY-FIELD-FIXTURE';
    const entry = app.window.collectPrintState('file');
    entry.history = [secret];
    entry.labels[0].privateNote = secret;
    const html = app.window.createFilledHtmlDocument({ current: entry, history: [secret] });
    assert.ok(!html.includes(secret));
    assert.ok(!('history' in payloadFrom(html).current));
    assert.ok(!('privateNote' in payloadFrom(html).current.labels[0]));
});

test('label text containing HTML script boundaries stays inert after saving and reopening', async (t) => {
    const app = await openApplication();
    t.after(() => app.dom.window.close());
    const text = '</script><script>window.exportInjection = true</script><!--<img src=x onerror=alert(1)>';
    app.window.setLabelData(1, label(text));
    const file = exportCurrent(app.window);
    const reopened = await openApplication(file.html);
    t.after(() => reopened.dom.window.close());
    assert.equal(reopened.window.exportInjection, undefined);
    assert.equal(reopened.document.getElementById('l1p1_1').value, text);
    assert.equal(reopened.document.querySelector('#label_1 .l1p1').textContent, text);
    assert.equal(reopened.document.querySelectorAll('script').length, 2);
    assert.deepEqual(reopened.requests, []);
    assert.deepEqual(reopened.errors.map((error) => error.message), []);
});

test('HTML saving still works when browser storage is unavailable', async (t) => {
    const app = await openApplication(sourceHtml, { noStorage: true });
    t.after(() => app.dom.window.close());
    app.window.setLabelData(1, label('Storage-free sample'));
    const file = exportCurrent(app.window);
    assert.equal(payloadFrom(file.html).current.labels[0].l1p1, 'Storage-free sample');
});

test('printing records local history and calls the browser print action', async (t) => {
    const app = await openApplication();
    t.after(() => app.dom.window.close());
    app.window.setLabelData(1, label('Print sample'));
    app.document.getElementById('printButton').click();
    assert.equal(app.window.printCalls, 1);
    assert.equal(app.window.readPrintHistory()[0].labels[0].l1p1, 'Print sample');
    app.document.getElementById('clearHistoryButton').click();
    assert.equal(app.window.readPrintHistory().length, 0);
});
