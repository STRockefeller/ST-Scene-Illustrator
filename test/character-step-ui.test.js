import test from 'node:test';
import assert from 'node:assert/strict';
import { showCharacterStep } from '../src/character-step.js';

function fakeDocument() {
    class Element {
        constructor(tag) { this.tag = tag; this.children = []; this.events = {}; this.parts = {}; this.options = []; this.value = ''; }
        setAttribute() {}
        append(...nodes) { this.children.push(...nodes); }
        replaceChildren(...nodes) { this.children = nodes; }
        add(option) { this.options.push(option); }
        addEventListener(event, callback) { this.events[event] = callback; }
        querySelector(selector) { return this.parts[selector] ??= new Element(selector); }
        querySelectorAll(tag) { return this.children.flatMap(child => [...(child.tag === tag ? [child] : []), ...child.querySelectorAll(tag)]); }
        showModal() { this.modal = true; }
        close() { this.modal = false; }
        remove() { this.removed = true; }
        focus() {}
    }
    const previousDocument = globalThis.document;
    const previousOption = globalThis.Option;
    let dialog;
    globalThis.document = { activeElement: null, body: { append() {} }, createElement(tag) { const element = new Element(tag); if (tag === 'dialog') dialog = element; return element; } };
    globalThis.Option = class { constructor(text, value) { this.text = text; this.value = value; } };
    return { get dialog() { return dialog; }, restore() { globalThis.document = previousDocument; if (previousOption === undefined) delete globalThis.Option; else globalThis.Option = previousOption; } };
}

test('existing character confirmation reuses editable draft without a character model request', async () => {
    const dom = fakeDocument();
    try {
        let requests = 0;
        const characters = { Alice: { hair: 'black', clothing: 'coat', locked: { hair: true }, customFields: [{ label: 'Eyes', value: 'brown' }] } };
        const pending = showCharacterStep({ characters, subjectName: 'Alice', analyze: async () => { requests++; } });
        const inputs = dom.dialog.parts['.si-state-review'].querySelectorAll('input');
        assert.equal(inputs[1].disabled, true);
        inputs[2].value = 'jacket'; inputs[2].events.input();
        const actions = dom.dialog.parts['.si-error-actions'].children;
        assert.match(actions[0].innerHTML, /fa-magnifying-glass/);
        actions[1].events.click();
        const confirmed = await pending;
        assert.equal(requests, 0);
        assert.equal(confirmed.subjectName, 'Alice');
        assert.equal(confirmed.characters.Alice.clothing, 'jacket');
        assert.equal(characters.Alice.clothing, 'coat');
        assert.equal(dom.dialog.removed, true);
    } finally { dom.restore(); }
});

test('cancel during character analysis aborts the job and ignores its late result', async () => {
    const dom = fakeDocument();
    try {
        let finishRequest;
        const controller = new AbortController();
        const pending = showCharacterStep({ characters: {}, signal: controller.signal, onCancel: () => controller.abort(), analyze: () => new Promise(resolve => { finishRequest = resolve; }) });
        const actions = dom.dialog.parts['.si-error-actions'].children;
        const analysis = actions[0].events.click();
        assert.equal(actions[1].disabled, true);
        assert.equal(actions[2].disabled, false);
        actions[2].events.click();
        assert.equal(await pending, null);
        assert.equal(controller.signal.aborted, true);
        finishRequest({ characters: { Late: {} }, warnings: [] });
        await analysis;
        assert.equal(dom.dialog.parts.select.options.length, 2);
        assert.equal(dom.dialog.removed, true);
    } finally { dom.restore(); }
});
