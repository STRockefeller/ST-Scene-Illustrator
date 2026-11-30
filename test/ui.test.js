import test from 'node:test';
import assert from 'node:assert/strict';
import { showBusyIndicator, showAnalysisError } from '../src/ui.js';

test('error dialog preserves selectable report and survives failed clipboard access', async () => {
    const previousDocument = globalThis.document;
    const nodes = {};
    const node = selector => nodes[selector] ??= { setAttribute() {}, addEventListener(name, fn) { this[name] = fn; }, focus() {}, select() { this.selected = true; } };
    const dialog = { setAttribute() {}, querySelector: node, addEventListener(name, fn) { this[name] = fn; }, showModal() { this.modal = true; }, close() { this.modal = false; this.closeHandler?.(); }, remove() {} };
    globalThis.document = { createElement: () => dialog, body: { append() {} } };
    try {
        showAnalysisError(new Error('<unsafe>'), { attempts: [{ finishReason: 'length' }] });
        assert.equal(dialog.modal, true);
        assert.equal(nodes.p.textContent, '<unsafe>');
        assert.match(nodes.textarea.value, /length/);
        // Force a clipboard failure independently of host clipboard availability.
        const savedNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
        Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async () => { throw new Error('denied'); } } } });
        try { await nodes['.si-copy-error'].click(); }
        finally { if (savedNavigator) Object.defineProperty(globalThis, 'navigator', savedNavigator); else delete globalThis.navigator; }
        assert.equal(nodes.textarea.selected, true);
        assert.equal(dialog.modal, true);
    } finally { globalThis.document = previousDocument; }
});

test('busy modal blocks until settled, cancels once, and restores focus on cleanup', () => {
    const previousDocument = globalThis.document;
    let restored = 0;
    let cancels = 0;
    const listeners = {};
    const title = {};
    const status = {};
    const button = { setAttribute() {}, addEventListener: (name, fn) => { listeners['button:' + name] = fn; } };
    const dialog = {
        setAttribute() {}, querySelector: selector => selector === 'h3' ? title : selector === 'p' ? status : button,
        addEventListener: (name, fn) => { listeners[name] = fn; },
        showModal() { this.modal = true; }, close() { this.modal = false; }, remove() { this.removed = true; },
    };
    globalThis.document = { activeElement: { isConnected: true, focus() { restored++; } },
        createElement: () => dialog, body: { append() {} } };
    try {
        const busy = showBusyIndicator('Analyzing', () => { cancels++; });
        assert.equal(dialog.modal, true);
        busy.update('Generating');
        assert.equal(status.textContent, 'Generating');
        let prevented = false;
        listeners.cancel({ preventDefault() { prevented = true; } });
        listeners['button:click']();
        assert.equal(prevented, true);
        assert.equal(cancels, 1);
        assert.equal(button.disabled, true);
        assert.equal(dialog.modal, true);
        const cancelMessage = status.textContent;
        busy.update('late progress');
        assert.equal(status.textContent, cancelMessage);
        busy.close();
        assert.equal(dialog.modal, false);
        assert.equal(dialog.removed, true);
        assert.equal(restored, 1);
    } finally { globalThis.document = previousDocument; }
});
