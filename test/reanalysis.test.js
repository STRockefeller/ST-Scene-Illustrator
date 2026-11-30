import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import * as core from '../src/core.js';
import * as prompts from '../src/prompts.js';

const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');
const implementation = source.slice(source.indexOf('async function reanalyzeScene('), source.indexOf('function syncSceneFromCard('));

function harness(responses) {
    const scene = { id: 'old-id', messageId: 0, paragraphIndex: 0, style: 'booru', enabled: false, directPrompt: 'old', candidates: ['old.png'], selectedUrl: 'old.png' };
    const context = { chatId: 'chat', chat: [{ mes: 'She waves.' }] };
    const state = { characters: { Alice: { hair: 'black', locked: { hair: true } } } };
    const controls = [{ disabled: false, matches: () => false }, { disabled: true, matches: () => false }];
    const progress = { textContent: '' };
    const overlay = { isConnected: true, querySelectorAll: () => controls, querySelector: () => progress };
    let replacement;
    let saves = 0;
    const requests = [];
    const errors = [];
    const card = { closest: () => overlay, querySelector: selector => ({ value: selector === '.si-subject' ? 'Alice' : 'Close-up, looking at camera' }), replaceWith: value => { replacement = value; } };
    const globals = { ...core, ...prompts, AbortController, DOMException, console,
        showBusyIndicator: () => ({ close() {}, update() {} }), cancelActiveJob: () => {},
        showAnalysisError: error => errors.push(error.message), analysisErrorReport: () => ({}),
        prepareCharacters: async () => ({ characters: structuredClone(state.characters), subjectName: 'Alice', warnings: [], characterFree: false }),
        activeJob: null, tr: value => value, getContext: () => context, getChatState: () => state,
        syncSceneFromCard: () => {}, collectCharacterReference: async () => 'reference', collectChatContext: () => 'context',
        requestAnalysis: async prompt => { requests.push(prompt); return responses(requests.length, globals); },
        saveChatState: () => { saves++; }, createSceneCard: () => ({ querySelector: () => ({ checked: true }) }), compactButtons: () => {},
        toastr: { warning: () => {}, error: value => errors.push(value) },
    };
    vm.createContext(globals);
    vm.runInContext(implementation, globals);
    return { run: () => globals.reanalyzeScene(card, scene, 0), scene, state, requests, errors, controls, globals,
        get saves() { return saves; }, get replacement() { return replacement; } };
}

const output = name => ({ scenes: [{ title: 'Wave', paragraphIndex: 0, anchorText: 'She waves.', camera: 'medium shot', visibleCharacters: [{ name }], directPrompt: 'A person waves.', booruPrompt: 'solo, waving', negativePrompt: '' }], characterUpdates: [] });

test('scene stage keeps prompts and ignores unrequested state updates', async () => {
    const h = harness(() => ({ ...output('Alice'), characterUpdates: [{ name: 'Alice', hair: 'invented', evidence: {} }, { name: 'Bob', clothing: 'invented', evidence: {} }] }));
    await h.run();
    assert.equal(h.requests.length, 1);
    assert.equal(h.saves, 1);
    assert.equal(h.errors.length, 0);
    assert.equal(h.scene.directPrompt, 'A person waves.');
    assert.equal(h.scene.updateWarnings.length, 0);
    assert.equal(h.state.characters.Alice.hair, 'black');
    assert.equal(h.state.characters.Bob, undefined);
});

test('reanalysis repairs a wrong subject with original context and replaces only after success', async () => {
    const h = harness(call => output(call === 1 ? 'Bob' : 'Alice'));
    await h.run();
    assert.equal(h.requests.length, 2);
    assert.ok(h.requests[1].includes(h.requests[0]));
    assert.equal(h.scene.id, 'old-id');
    assert.equal(h.scene.style, 'booru');
    assert.equal(h.scene.enabled, false);
    assert.equal(h.scene.subjectName, 'Alice');
    assert.equal(h.scene.visibleCharacters[0].name, 'Alice');
    assert.deepEqual(Array.from(h.scene.candidates), []);
    assert.equal(h.scene.selectedUrl, '');
    assert.equal(h.saves, 1);
    assert.ok(h.replacement);
    assert.equal(h.state.characters.Alice.hair, 'black');
    assert.deepEqual(h.controls.map(control => control.disabled), [false, true]);
});

test('failed repair preserves previous scene and candidates', async () => {
    const h = harness(() => output('Bob'));
    await h.run();
    assert.equal(h.requests.length, 2);
    assert.equal(h.saves, 0);
    assert.equal(h.scene.directPrompt, 'old');
    assert.equal(h.scene.selectedUrl, 'old.png');
    assert.equal(h.replacement, undefined);
    assert.equal(h.errors.length, 1);
    assert.equal(h.globals.activeJob, null);
});

test('canceled reanalysis never saves or replaces its result', async () => {
    const h = harness((call, globals) => { globals.activeJob.cancelled = true; return output('Alice'); });
    await h.run();
    assert.equal(h.saves, 0);
    assert.equal(h.replacement, undefined);
    assert.equal(h.scene.selectedUrl, 'old.png');
    assert.equal(h.errors.length, 0);
});

test('canceling character confirmation during reanalysis keeps old candidates and sends no model request', async () => {
    const h = harness(() => output('Alice'));
    h.globals.prepareCharacters = async () => null;
    await h.run();
    assert.equal(h.requests.length, 0);
    assert.equal(h.saves, 0);
    assert.equal(h.scene.selectedUrl, 'old.png');
    assert.equal(h.replacement, undefined);
    assert.equal(h.globals.activeJob, null);
});


test('extra requirements reach both initial and repair prompts and survive replacement', async () => {
    const h = harness(call => output(call === 1 ? 'Bob' : 'Alice'));
    await h.run();
    assert.equal(h.scene.extraRequirements, 'Close-up, looking at camera');
    for (const prompt of h.requests) assert.match(prompt, /USER EXTRA REQUIREMENTS[\s\S]*Close-up, looking at camera/);
});

test('transport-wrapped scene output is parsed before validation', async () => {
    const h = harness(() => ({ choices: [{ message: { content: JSON.stringify(output('Alice')) } }] }));
    await h.run();
    assert.equal(h.requests.length, 1);
    assert.equal(h.saves, 1);
});
