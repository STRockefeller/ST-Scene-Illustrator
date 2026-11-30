import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import * as core from '../src/core.js';
import * as prompts from '../src/prompts.js';
import { analyzeCharacterState, CHARACTER_SYSTEM } from '../src/character-step.js';

const fullUpdate = value => ({ name: '', appearance: '', hair: '', clothing: '', condition: '', accessories: '', ...value,
    evidence: { name: '', appearance: '', hair: '', clothing: '', condition: '', accessories: '', ...value.evidence } });

test('character-only analysis validates each update and preserves locked state', async () => {
    const characters = { Alice: { hair: 'black', clothing: 'coat', locked: { hair: true } } };
    const result = await analyzeCharacterState({ characters, sourceText: 'Alice has red hair. Bob wears a coat.', reference: '', chatContext: '', subjectName: '',
        request: async (prompt, system) => {
            assert.equal(system, CHARACTER_SYSTEM);
            assert.match(prompt, /TARGET PASSAGE/);
            return { characterUpdates: [
                { name: 'Alice', hair: 'red', evidence: { hair: 'Alice has red hair.' } },
                { name: 'Bob', clothing: 'coat', evidence: { name: 'Bob wears a coat.', clothing: 'Bob wears a coat.' } },
                { name: 'Fake', hair: 'blue', evidence: {} },
            ].map(fullUpdate) };
        } });
    assert.equal(result.characters.Alice.hair, 'black');
    assert.equal(result.characters.Bob.clothing, 'coat');
    assert.equal(result.characters.Fake, undefined);
    assert.equal(result.warnings.length, 1);
    assert.equal(characters.Bob, undefined);
});

const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');
const implementation = source.slice(source.indexOf('async function analyzeMessage('), source.indexOf('async function prepareCharacters('));
function harness(selection, confirmed) {
    const state = { characters: { Alice: { hair: 'black' } } };
    const context = { chatId: 'chat', chat: [{ mes: 'Alice waves.' }] };
    const calls = [];
    let saves = 0;
    let scenes;
    const globals = { ...core, ...prompts, AbortController, DOMException, console, activeJob: null,
        getContext: () => context, getChatState: () => state, settings: { maxScenes: 3 }, tr: value => value,
        prepareCharacters: async (...args) => { calls.push(['characters', args[2]]); return confirmed; },
        showBusyIndicator: () => ({ close() {} }), cancelActiveJob() {}, collectCharacterReference: async () => '', collectChatContext: () => '',
        requestAnalysis: async prompt => { calls.push(['scenes', prompt]); return { scenes: [{ title: 'Wave', paragraphIndex: 0, anchorText: 'Alice waves.', camera: 'medium', visibleCharacters: [{ name: 'Alice' }], directPrompt: 'A person waves.', booruPrompt: 'solo, waving' }], characterUpdates: [{ name: 'Alice', hair: 'invented' }] }; },
        saveChatState: () => { saves++; }, openWorkbench: (_id, value) => { scenes = value; }, showAnalysisError: error => { throw error; }, analysisErrorReport: () => ({}), toastr: { warning() {}, error() {} },
    };
    vm.createContext(globals); vm.runInContext(implementation, globals);
    return { run: () => globals.analyzeMessage(0, selection), calls, state, get saves() { return saves; }, get scenes() { return scenes; } };
}

test('whole-message and selection analysis both confirm state before scene generation', async () => {
    for (const selection of ['', 'Alice waves.']) {
        const h = harness(selection, { characters: { Alice: { hair: 'confirmed' } }, subjectName: 'Alice', warnings: ['state warning'] });
        await h.run();
        assert.deepEqual(h.calls.map(call => call[0]), ['characters', 'scenes']);
        assert.match(h.calls[1][1], /CONFIRMED CHARACTER STATE/);
        assert.match(h.calls[1][1], /confirmed/);
        assert.equal(h.state.characters.Alice.hair, 'confirmed');
        assert.equal(h.scenes[0].updateWarnings[0], 'state warning');
        assert.equal(h.saves, 1);
    }
});

test('canceling character confirmation sends no scene request and saves nothing', async () => {
    const h = harness('', null);
    await h.run();
    assert.equal(h.calls.length, 1);
    assert.equal(h.saves, 0);
    assert.equal(h.state.characters.Alice.hair, 'black');
});

test('scene-only prompts and validation support character-free scenes', () => {
    const prompt = prompts.buildAnalysisPrompt({ paragraphs: ['A room.'], characterState: {}, chatContext: '', maxScenes: 1, sceneOnly: true, characterFree: true });
    assert.match(prompt, /characterUpdates: \[\]/);
    assert.match(prompt, /visibleCharacters must be \[\]/);
    const data = { scenes: [{ paragraphIndex: 0, anchorText: 'A room.', camera: 'wide', directPrompt: 'A room.', booruPrompt: 'room', visibleCharacters: [] }] };
    assert.deepEqual(core.validateAnalysis(data, 1, 1, { characterFree: true }), []);
    data.scenes[0].visibleCharacters.push({ name: 'Someone' });
    assert.ok(core.validateAnalysis(data, 1, 1, { characterFree: true }).length);
});
