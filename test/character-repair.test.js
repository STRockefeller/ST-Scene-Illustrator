import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeCharacterState } from '../src/character-step.js';
import { CHARACTER_SCHEMA } from '../src/prompts.js';

const update = name => ({ name, appearance: '', hair: '', clothing: 'coat', condition: '', accessories: '', evidence: { name, appearance: '', hair: '', clothing: `${name} wears a coat.`, condition: '', accessories: '' } });
const input = { characters: {}, sourceText: 'Alice wears a coat. Bob wears a coat.', reference: '', chatContext: '', subjectName: '' };

test('selected existing character uses canonical baseline and repairs a wrong identity', async () => {
    const characters = { Alice: { hair: 'black', clothing: 'blue coat', locked: { hair: true }, customFields: [{ id: 'eyes', label: 'Eyes', value: 'green', locked: true }] }, Bob: { clothing: 'jacket' } };
    let calls = 0;
    const result = await analyzeCharacterState({ characters, subjectName: 'Alice', sourceText: 'She puts on a red coat. Her hair is red.', reference: 'Alice wears a blue coat.', chatContext: '',
        request: async (prompt, _system, schema) => {
            calls++;
            assert.match(prompt, /USER-SELECTED EXISTING CHARACTER/);
            assert.match(prompt, /SELECTED CHARACTER BASELINE/);
            assert.match(prompt, /blue coat/);
            assert.deepEqual(schema.value.properties.characterUpdates.items.properties.name.enum, ['Alice']);
            return { characterUpdates: [{ name: calls === 1 ? 'Bob' : 'Alice', appearance: '', hair: 'red', clothing: 'red coat', condition: '', accessories: '', evidence: {
                name: '', appearance: '', hair: 'Her hair is red.', clothing: 'She puts on a red coat.', condition: '', accessories: '',
            } }] };
        } });
    assert.equal(calls, 2);
    assert.equal(result.characters.Alice.clothing, 'red coat');
    assert.equal(result.characters.Alice.hair, 'black');
    assert.deepEqual(result.characters.Alice.customFields, characters.Alice.customFields);
    assert.equal(result.characters.Bob.clothing, 'jacket');
    assert.equal(characters.Alice.clothing, 'blue coat');
    assert.deepEqual(result.warnings, []);
    assert.equal(CHARACTER_SCHEMA.value.properties.characterUpdates.items.properties.name.enum, undefined);
});

test('new character initialization can combine card appearance and current narrative facts', async () => {
    let calls = 0;
    const result = await analyzeCharacterState({ characters: {}, sourceText: 'She takes folded banknotes from her pocket.',
        reference: 'Character name: Kiki\ndescription:\nKiki has brown hair and green eyes. She wears a blue coat.', chatContext: 'Kiki enters the room.', subjectName: '',
        request: async prompt => {
            calls++;
            assert.match(prompt, /Initialize missing appearance and hair/);
            return { characterUpdates: [{ name: 'Kiki', appearance: 'green eyes', hair: 'brown hair', clothing: 'blue coat', condition: '', accessories: 'folded banknotes', evidence: {
                name: 'Kiki', appearance: 'green eyes', hair: 'brown hair', clothing: 'blue coat', condition: '', accessories: 'takes folded banknotes from her pocket',
            } }] };
        } });
    assert.equal(calls, 1);
    assert.equal(result.characters.Kiki.hair, 'brown hair');
    assert.equal(result.characters.Kiki.accessories, 'folded banknotes');
    assert.deepEqual(result.warnings, []);
});

test('quotes cannot be fabricated by crossing source boundaries', async () => {
    const result = await analyzeCharacterState({ ...input, sourceText: 'Alice', reference: 'wears a coat.', request: async () => ({ characterUpdates: [{ ...update('Alice'), evidence: { ...update('Alice').evidence, clothing: 'Alice\n\nwears a coat.' } }] }) });
    assert.equal(result.characters.Alice, undefined);
    assert.ok(result.warnings.length);
});

test('missing evidence gets one repair with full schema, example and original source', async () => {
    let calls = 0;
    const result = await analyzeCharacterState({ ...input, request: async (prompt, _system, schema) => {
        calls++;
        assert.equal(schema, CHARACTER_SCHEMA);
        assert.match(prompt, /Example ONLY/);
        if (calls === 1) return { characterUpdates: [{ ...update('Alice'), evidence: undefined }] };
        assert.match(prompt, /evidence/);
        assert.ok(prompt.includes(input.sourceText));
        return { characterUpdates: [update('Alice')] };
    } });
    assert.equal(calls, 2);
    assert.equal(result.characters.Alice.clothing, 'coat');
    assert.deepEqual(result.warnings, []);
});

test('failed repair skips only invalid update while preserving first-pass successes', async () => {
    let calls = 0;
    const result = await analyzeCharacterState({ ...input, request: async () => {
        calls++;
        return { characterUpdates: calls === 1 ? [update('Alice'), { ...update('Bob'), evidence: undefined }] : [] };
    } });
    assert.equal(calls, 2);
    assert.equal(result.characters.Alice.clothing, 'coat');
    assert.equal(result.characters.Bob, undefined);
    assert.ok(result.warnings.some(warning => warning.includes('evidence')));
});

test('repeated malformed JSON or request errors stop after one repair and allow continuation', async () => {
    for (const response of ['{broken', null]) {
        let calls = 0;
        const result = await analyzeCharacterState({ ...input, characters: { Existing: { hair: 'black' } }, request: async () => {
            calls++;
            if (response === null) throw new Error('request failed');
            return response;
        } });
        assert.equal(calls, 2);
        assert.equal(result.characters.Existing.hair, 'black');
        assert.ok(result.warnings.length);
    }
});

test('cancel never starts a repair request', async () => {
    let calls = 0;
    await assert.rejects(analyzeCharacterState({ ...input, request: async () => { calls++; throw new DOMException('Canceled', 'AbortError'); } }), { name: 'AbortError' });
    assert.equal(calls, 1);
});

