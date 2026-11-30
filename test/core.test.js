import test from 'node:test';
import assert from 'node:assert/strict';
import {
    buildImagineCommand, buildSceneMarkdown, coerceAnalysisPayload, composeNegativePrompt, composePromptPrefix, createChatState, createEmptyCharacterState, hasSceneMarkdown, isTemporaryImageUrl, mergeCharacterUpdates, normalizeSettings, stripAllSceneMarkdown, upsertSceneMarkdown,
    normalizeAnalysis, parseAnalysisResponse, quoteSlashArgument, scenePrompt, splitParagraphs, validateAnalysis, validateCharacterGrounding, filterCharacterUpdates,
} from '../src/core.js';
import { SYSTEM_PROMPT, buildAnalysisPrompt, buildRepairPrompt } from '../src/prompts.js';

test('bad character updates are skipped independently and never block valid scenes', () => {
    const grounding = { characters: { Alice: { hair: 'black' } }, sourceText: 'Alice wears a coat.' };
    const good = { name: 'Alice', clothing: 'coat', evidence: { clothing: 'wears a coat' } };
    const bad = { name: 'Unknown', hair: 'blond', evidence: {} };
    const data = { scenes: [validScene()], characterUpdates: [good, bad, null] };
    assert.deepEqual(validateAnalysis(data, 2, 3, grounding), []);
    const result = filterCharacterUpdates(data.characterUpdates, grounding);
    assert.deepEqual(result.accepted, [good]);
    assert.equal(result.warnings.length, 2);
    const merged = mergeCharacterUpdates(grounding.characters, result.accepted, grounding);
    assert.equal(merged.Alice.clothing, 'coat');
    assert.equal(merged.Alice.hair, 'black');
    assert.equal(merged.Unknown, undefined);
    assert.equal(data.scenes[0].directPrompt, validScene().directPrompt);
    assert.ok(validateAnalysis({ ...data, scenes: [{ ...validScene(), directPrompt: '' }] }, 2, 3, grounding).length);
});

function validScene() {
    return {
        title: '教室後方', paragraphIndex: 1, anchorText: '她回頭', camera: 'rear-facing medium shot', composition: 'subject at center',
        visibleCharacters: [{ name: '林曉', visualDescription: 'young woman with long black hair and blue school uniform', action: 'turning around', position: 'center foreground' }],
        visibleObjects: ['potted plant', 'rear windows'], lighting: 'soft afternoon sunlight',
        directPrompt: 'A dynamic rear-facing medium shot inside a spacious Japanese high school classroom shows one athletic young woman with long black hair tied in a high ponytail and wearing a fitted blue volleyball uniform. She twists sharply at the waist with focused eyes and tense shoulders beside tall rear windows and a green potted plant. Soft afternoon sunlight creates rim light, long shadows, natural depth, crisp fabric detail, and a coherent single-camera perspective.',
        booruPrompt: '1girl, solo, athletic girl, long black hair, high ponytail, focused eyes, blue volleyball uniform, fitted jersey, shorts, twisting waist, looking back, tense shoulders, dynamic pose, classroom, Japanese high school, rear windows, potted plant, wooden floor, afternoon, medium shot, rear view, dynamic angle, rule of thirds, coherent perspective, rim light, long shadows, warm colors, detailed background, masterpiece, best quality, ultra-detailed, cinematic lighting, depth of field',
        negativePrompt: 'text, watermark, impossible perspective',
    };
}

test('splits Traditional Chinese and mixed newline paragraphs', () => {
    assert.deepEqual(splitParagraphs('段落甲\r\n\r\n段落乙<br><br>Paragraph C'), ['段落甲', '段落乙', 'Paragraph C']);
});

test('parses fenced and noisy JSON', () => {
    assert.deepEqual(parseAnalysisResponse('```json\n{"scenes":[],"characterUpdates":[]}\n```').scenes, []);
    assert.equal(parseAnalysisResponse('note {"scenes":[1],"characterUpdates":[]} trailing').scenes[0], 1);
});

test('rejects empty scene prompts', () => {
    const scene = validScene(); scene.directPrompt = ''; scene.booruPrompt = '';
    const errors = validateAnalysis({ scenes: [scene], characterUpdates: [] }, 2, 3);
    assert.ok(errors.some(error => error.includes('direct prompt 過短')));
    assert.ok(errors.some(error => error.includes('booru prompt 過短')));
});

test('accepts a complete camera-visible scene', () => {
    assert.deepEqual(validateAnalysis({ scenes: [validScene()], characterUpdates: [] }, 2, 3), []);
});

test('rejects multiple visible characters instead of silently dropping them', () => {
    const scene = validScene();
    scene.visibleCharacters.push({ ...scene.visibleCharacters[0], name: 'Alice' });
    const payload = coerceAnalysisPayload({ scenes: [scene], characterUpdates: [] });
    const errors = validateAnalysis(payload, 2, 3);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /at most one visible character|最多只能有一名可見角色/);
    assert.equal(payload.scenes[0].visibleCharacters.length, 2);
});

test('allows zero or one visible character while preserving multiple character updates', () => {
    for (const visibleCharacters of [[], validScene().visibleCharacters]) {
        const updates = [
            { name: '林曉', hair: 'ponytail' },
            { name: 'Alice', clothing: 'red coat' },
        ];
        const payload = { scenes: [{ ...validScene(), visibleCharacters }], characterUpdates: updates };
        assert.deepEqual(validateAnalysis(payload, 2, 3), []);
        const normalized = normalizeAnalysis(payload, ['第一段', '第二段'], 1);
        const state = mergeCharacterUpdates({}, normalized.characterUpdates);
        assert.equal(state['林曉'].hair, 'ponytail');
        assert.equal(state.Alice.clothing, 'red coat');
    }
});

test('missing anchors recover from the indexed source without requiring model repair', () => {
    for (const anchorText of [undefined, null, '', '  ']) {
        const paragraphs = ['第一段。', '她回頭看向窗外。'];
        const payload = coerceAnalysisPayload({ scenes: [{ ...validScene(), anchorText }] }, paragraphs);
        assert.deepEqual(validateAnalysis(payload, paragraphs.length), []);
        const scene = normalizeAnalysis(payload, paragraphs, 1).scenes[0];
        assert.equal(scene.anchorText, paragraphs[1]);
        assert.equal(scene.anchorRecovered, true);
    }
});

test('anchor recovery preserves supplied quotes and rejects unknown placement', () => {
    const supplied = coerceAnalysisPayload({ scenes: [validScene()] }, ['第一段。', '她回頭看向窗外。']);
    assert.equal(supplied.scenes[0].anchorText, '她回頭');
    assert.equal(supplied.scenes[0].anchorRecovered, undefined);
    for (const paragraphIndex of [-1, 2, '1', undefined]) {
        const payload = coerceAnalysisPayload({ scenes: [{ ...validScene(), paragraphIndex, anchorText: '' }] }, ['第一段。', '第二段。']);
        assert.equal(payload.scenes[0].anchorText, '');
        assert.ok(validateAnalysis(payload, 2).length >= 2);
    }
});

test('locked appearance fields survive incremental updates', () => {
    const current = { Alice: { hair: 'braided hair', clothing: 'red coat', locked: { hair: true } } };
    const result = mergeCharacterUpdates(current, [{ name: 'Alice', hair: 'ponytail', clothing: 'white dress', appearance: '', condition: '', accessories: '' }]);
    assert.equal(result.Alice.hair, 'braided hair');
    assert.equal(result.Alice.clothing, 'white dress');
});

test('slash command safely quotes pipes, quotes, slashes, and newlines', () => {
    const quoted = quoteSlashArgument('woman | "portrait"\\test\nnext');
    assert.equal(quoted, '"woman | \\"portrait\\"\\\\test next"');
    const command = buildImagineCommand('a | b', 'bad "text"');
    assert.match(command, /^\/imagine quiet=true gallery=false negative=/);
    assert.ok(command.includes('"a | b"'));
});

test('settings and chat metadata migrate to bounded defaults', () => {
    const settings = normalizeSettings({ candidateCount: 99, maxScenes: 0, promptStyle: 'unknown' });
    assert.equal(settings.candidateCount, 8); assert.equal(settings.maxScenes, 1); assert.equal(settings.promptStyle, 'direct');
    assert.deepEqual(createChatState({ characters: null }).characters, {});
});

test('analysis prompt explicitly enforces camera visibility and proper-noun expansion', () => {
    const prompt = buildAnalysisPrompt({ selectionText: '', maxScenes: 3, paragraphs: ['黑板在前方。', '她回頭看向後方的盆栽。'], characterState: {}, characterReference: '', chatContext: '' });
    assert.match(prompt, /TARGET MESSAGE PARAGRAPHS/);
    assert.match(SYSTEM_PROMPT, /one camera position/);
    assert.match(SYSTEM_PROMPT, /Only in directPrompt and booruPrompt, replace private proper nouns/);
    assert.match(SYSTEM_PROMPT, /opposite views/);
});

test('selects direct and booru prompt styles', () => {
    assert.equal(scenePrompt({ directPrompt: 'direct', booruPrompt: 'tags' }, 'direct'), 'direct');
    assert.equal(scenePrompt({ directPrompt: 'direct', booruPrompt: 'tags' }, 'booru'), 'tags');
});

test('composes the exact official positive and negative prompts shown in UI', () => {
    assert.equal(composePromptPrefix('masterpiece, {prompt}, best quality', '1girl, spiking volleyball'), 'masterpiece, 1girl, spiking volleyball, best quality');
    assert.equal(composePromptPrefix('masterpiece', '1girl, spiking volleyball'), 'masterpiece, 1girl, spiking volleyball');
    assert.equal(composeNegativePrompt('bad hands', 'low quality, text'), 'bad hands, low quality, text');
});

test('a candidate batch reuses one byte-identical command', () => {
    const command = buildImagineCommand('fixed detailed prompt', 'fixed negative');
    const batch = Array.from({ length: 4 }, () => command);
    assert.equal(new Set(batch).size, 1);
});


test('recognizes only root user images as temporary candidates', () => {
    assert.equal(isTemporaryImageUrl('user/images/June_28_2026.png'), true);
    assert.equal(isTemporaryImageUrl('/user/images/June_28_2026.png?x=1'), true);
    assert.equal(isTemporaryImageUrl('user/images/Alice/scene.png'), false);
});

test('writes, replaces, and strips editable scene Markdown blocks', () => {
    const scene = { id: 'abc-123', title: 'Volleyball spike', selectedUrl: 'user/images/Alice/scene.png', paragraphIndex: 0 };
    const markdown = buildSceneMarkdown(scene);
    assert.match(markdown, /!\[Volleyball spike\]\(<user\/images\/Alice\/scene\.png>\)/);
    const inserted = upsertSceneMarkdown('Paragraph A\n\nParagraph B', scene);
    assert.equal(hasSceneMarkdown(inserted, scene.id), true);
    assert.ok(inserted.indexOf('scene-illustrator:abc-123') < inserted.indexOf('Paragraph B'));
    const replaced = upsertSceneMarkdown(inserted, { ...scene, selectedUrl: 'user/images/Alice/new.png' });
    assert.equal((replaced.match(/scene-illustrator:abc-123/g) ?? []).length, 2);
    assert.match(replaced, /new\.png/);
    assert.equal(stripAllSceneMarkdown(replaced), 'Paragraph A\n\nParagraph B');
});

test('manual characters and arbitrary custom fields survive state migration', () => {
    const state = createChatState({ characters: { Alice: {
        hair: 'high ponytail',
        customFields: [{ id: 'role', label: 'Team position', value: 'outside hitter', locked: true }],
    } } });
    assert.equal(state.characters.Alice.hair, 'high ponytail');
    assert.deepEqual(state.characters.Alice.customFields[0], { id: 'role', label: 'Team position', value: 'outside hitter', locked: true });
    assert.deepEqual(createEmptyCharacterState().customFields, []);
});

test('AI updates preserve user custom fields', () => {
    const current = createChatState({ characters: { Alice: {
        appearance: 'athletic girl',
        customFields: [{ id: 'uniform', label: 'Jersey number', value: '7', locked: true }],
    } } }).characters;
    const result = mergeCharacterUpdates(current, [{ name: 'Alice', appearance: 'tall athletic girl', hair: '', clothing: '', condition: '', accessories: '' }]);
    assert.equal(result.Alice.appearance, 'tall athletic girl');
    assert.equal(result.Alice.customFields[0].value, '7');
});

test('missing character updates and visible-character state do not block a valid scene', () => {
    const payload = coerceAnalysisPayload({ scenes: [{ ...validScene(), visibleCharacters: undefined }], characterUpdates: undefined });
    assert.deepEqual(payload.characterUpdates, []);
    assert.deepEqual(payload.scenes[0].visibleCharacters, []);
    assert.deepEqual(validateAnalysis(payload, 2, 3), []);
});


test('concise grounded prompts do not need invented padding', () => {
    const scene = { ...validScene(), directPrompt: 'A person turns around.', booruPrompt: 'solo, turning around' };
    assert.deepEqual(validateAnalysis({ scenes: [scene] }, 2), []);
});

test('new characters require explicit names and per-field source quotes', () => {
    const grounding = { characters: { Alice: {} }, sourceText: 'Alice waves. Bob wears a red coat.' };
    const update = { name: 'Bob', clothing: 'red coat', evidence: { name: 'Bob wears a red coat.', clothing: 'Bob wears a red coat.' } };
    assert.deepEqual(validateCharacterGrounding({ characterUpdates: [update] }, grounding), []);
    assert.equal(mergeCharacterUpdates(grounding.characters, [update], grounding).Bob.clothing, 'red coat');
    assert.throws(() => mergeCharacterUpdates(grounding.characters, [{ ...update, name: 'Invented' }], grounding), /Unknown character/);
    assert.ok(validateCharacterGrounding({ characterUpdates: [{ ...update, hair: 'blond' }] }, grounding).some(error => error.includes('hair')));
    assert.ok(validateCharacterGrounding({ scenes: [{ visibleCharacters: [{ name: 'Ally' }] }] }, grounding).length);
});

test('selection grounding excludes unrelated context and permits canonical existing names', () => {
    const grounding = { characters: { Alice: {} }, sourceText: 'She waves.' };
    assert.deepEqual(validateCharacterGrounding({ scenes: [{ visibleCharacters: [{ name: 'Alice' }] }], characterUpdates: [] }, grounding), []);
    assert.ok(validateCharacterGrounding({ characterUpdates: [{ name: 'Bob', clothing: 'red coat', evidence: { name: 'Bob wears a red coat.', clothing: 'Bob wears a red coat.' } }] }, grounding).length);
    assert.ok(validateCharacterGrounding({ characterUpdates: [{ name: 'Alice', condition: 'injured', evidence: {} }] }, grounding).length);
});

test('initial selection analysis keeps the selected moment authoritative over conflicting background', () => {
    const selection = 'Alice穿著紅衣，蹲下撿起鑰匙。';
    const prompt = buildAnalysisPrompt({ selectionText: selection, maxScenes: 3,
        paragraphs: ['Alice站在窗邊。', selection, 'Alice走出房間。'],
        characterState: { Alice: { clothing: 'blue coat' } },
        characterReference: 'Alice usually wears blue.', chatContext: 'Alice was standing by the window.' });
    assert.match(prompt, /SELECTION MODE: Produce exactly one scene/);
    assert.ok(prompt.lastIndexOf(selection) > prompt.indexOf('RECENT CHAT CONTEXT:'));
    assert.match(prompt, /not as a menu of alternative scenes/);
    assert.match(prompt, /both image prompts depict this selected moment/);
    assert.match(SYSTEM_PROMPT, /must not override explicit selected clothing/);
    assert.doesNotMatch(SYSTEM_PROMPT, /manually locked state, current tracker\/state metadata, recent narrative/);
    assert.ok(buildRepairPrompt('{}', ['wrong moment'], prompt).includes(prompt));
});

test('full-message analysis retains scene selection without a selected-passage brief', () => {
    const prompt = buildAnalysisPrompt({ selectionText: '  ', maxScenes: 3,
        paragraphs: ['Alice waves.'], characterState: {}, characterReference: '', chatContext: '' });
    assert.match(prompt, /Select between 1 and 3/);
    assert.doesNotMatch(prompt, /SELECTION MODE:|SELECTED PASSAGE \(primary image brief/);
});

test('repair request preserves original selection, state and references', () => {
    const original = buildAnalysisPrompt({ selectionText: 'Alice waves.', paragraphs: ['Alice waves.'], characterState: { Alice: { hair: 'black' } }, characterReference: 'reference', chatContext: 'earlier chat' });
    const repair = buildRepairPrompt('{bad}', ['invalid'], original);
    assert.ok(repair.includes(original));
    assert.ok(repair.includes('{bad}'));
});


test('designated subject is mandatory even when the passage omits the name', () => {
    const grounding = { characters: { Alice: { hair: 'black' }, Bob: {} }, sourceText: 'She waves.', subjectName: 'Alice' };
    const correct = { scenes: [{ visibleCharacters: [{ name: 'Alice' }] }], characterUpdates: [] };
    assert.deepEqual(validateCharacterGrounding(correct, grounding), []);
    for (const visibleCharacters of [[], [{ name: 'Bob' }]]) {
        assert.ok(validateCharacterGrounding({ ...correct, scenes: [{ visibleCharacters }] }, grounding).length);
    }
    assert.ok(validateCharacterGrounding({ ...correct, characterUpdates: [{ name: 'Bob' }] }, grounding).length);
    const prompt = buildAnalysisPrompt({ selectionText: 'She waves.', paragraphs: ['She waves.'], subjectName: 'Alice', characterState: grounding.characters, chatContext: '', characterReference: '' });
    assert.match(prompt, /USER-DESIGNATED SUBJECT: "Alice"/);
    assert.match(prompt, /Re-evaluate their CURRENT/);
    assert.ok(buildRepairPrompt('{}', ['wrong subject'], prompt).includes(prompt));
});


test('parses known API envelopes and text blocks without hiding missing scenes', () => {
    const payload = { scenes: [validScene()], characterUpdates: [] };
    const encoded = JSON.stringify(payload);
    for (const wrapper of [{ content: encoded }, { response: encoded }, { choices: [{ message: { content: encoded } }] }, { content: [{ type: 'thinking', text: 'ignore' }, { type: 'text', text: encoded }] }, JSON.stringify(encoded)]) {
        assert.deepEqual(parseAnalysisResponse(wrapper), payload);
    }
    assert.deepEqual(parseAnalysisResponse({}), {});
    assert.ok(validateAnalysis(parseAnalysisResponse('{}'), 2).length);
    assert.ok(validateAnalysis(coerceAnalysisPayload({ scenes: [null] }), 2).length);
});
