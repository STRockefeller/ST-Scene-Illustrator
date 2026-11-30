import { DEFAULT_SETTINGS, EMPTY_CHAT_STATE, METADATA_VERSION, PROMPT_STYLES } from './constants.js';

import { tr } from './i18n.js';

export function normalizeSettings(value = {}) {
    return {
        ...DEFAULT_SETTINGS, ...value,
        enabled: value.enabled !== false,
        candidateCount: clampInteger(value.candidateCount, 1, 8, DEFAULT_SETTINGS.candidateCount),
        maxScenes: clampInteger(value.maxScenes, 1, 3, DEFAULT_SETTINGS.maxScenes),
        contextMessages: clampInteger(value.contextMessages, 4, 200, DEFAULT_SETTINGS.contextMessages),
        maxAnalysisTokens: clampInteger(value.maxAnalysisTokens, 512, 16000, DEFAULT_SETTINGS.maxAnalysisTokens),
        promptStyle: PROMPT_STYLES[value.promptStyle] ? value.promptStyle : DEFAULT_SETTINGS.promptStyle,
        analysisSource: value.analysisSource === 'profile' ? 'profile' : 'current',
        analysisPreset: typeof value.analysisPreset === 'string' ? value.analysisPreset : '',
        analysisPresetApi: ['openai', 'textgenerationwebui'].includes(value.analysisPresetApi) ? value.analysisPresetApi : '',
    };
}

export function createChatState(value = {}) {
    const source = value && typeof value === 'object' ? value : {};
    const characters = {};
    for (const [name, character] of Object.entries(source.characters ?? {})) {
        const cleanName = String(name ?? '').trim();
        if (cleanName) characters[cleanName] = normalizeCharacterState(character);
    }
    return {
        ...structuredClone(EMPTY_CHAT_STATE),
        ...source,
        version: METADATA_VERSION,
        lastAnalyzedMessageId: Number.isInteger(source.lastAnalyzedMessageId) ? source.lastAnalyzedMessageId : -1,
        characters,
    };
}

export function createEmptyCharacterState() {
    return normalizeCharacterState({});
}

export function normalizeCharacterState(value = {}) {
    const source = value && typeof value === 'object' ? value : {};
    const locked = source.locked && typeof source.locked === 'object' ? { ...source.locked } : {};
    const customFields = Array.isArray(source.customFields) ? source.customFields.map((field, index) => ({
        id: String(field?.id || `custom-${index}`),
        label: String(field?.label ?? '').trim(),
        value: String(field?.value ?? '').trim(),
        locked: field?.locked !== false,
    })).filter(field => field.label || field.value) : [];
    return {
        appearance: String(source.appearance ?? ''),
        hair: String(source.hair ?? ''),
        clothing: String(source.clothing ?? ''),
        condition: String(source.condition ?? ''),
        accessories: String(source.accessories ?? ''),
        locked,
        customFields,
    };
}

export function coerceAnalysisPayload(value, paragraphs = []) {
    if (!value || typeof value !== 'object') return value;
    value.characterUpdates = Array.isArray(value.characterUpdates) ? value.characterUpdates : [];
    if (Array.isArray(value.scenes)) {
        for (const scene of value.scenes) {
            if (!scene || typeof scene !== 'object' || Array.isArray(scene)) continue;
            if (!String(scene.anchorText ?? '').trim() && Number.isInteger(scene.paragraphIndex)) {
                const paragraph = paragraphs[scene.paragraphIndex];
                if (typeof paragraph === 'string' && paragraph.trim()) {
                    scene.anchorText = Array.from(paragraph.trim()).slice(0, 40).join('');
                    scene.anchorRecovered = true;
                }
            }
            scene.visibleCharacters = Array.isArray(scene.visibleCharacters) ? scene.visibleCharacters : [];
            scene.visibleObjects = Array.isArray(scene.visibleObjects) ? scene.visibleObjects : [];
            scene.negativePrompt = String(scene.negativePrompt ?? '');
        }
    }
    return value;
}

export function splitParagraphs(text) {
    const normalized = String(text ?? '').replace(/<br\s*\/?>/gi, '\n').replace(/\r\n?/g, '\n').trim();
    if (!normalized) return [];
    return normalized.split(/\n\s*\n+/).map(part => part.trim()).filter(Boolean);
}

export function diagnoseAnalysisResponse(raw) {
    const choice = raw?.choices?.[0];
    const candidate = raw?.candidates?.[0];
    const reason = choice?.finish_reason ?? candidate?.finishReason ?? raw?.stop_reason ?? raw?.incomplete_details?.reason ?? raw?.finish_reason;
    const refusal = Boolean(choice?.message?.refusal || raw?.refusal || raw?.promptFeedback?.blockReason
        || raw?.output?.some?.(item => item?.content?.some?.(block => block?.type === 'refusal')));
    const usage = raw?.usage ?? raw?.usageMetadata;
    const tokenUsage = {};
    for (const key of ['prompt_tokens', 'completion_tokens', 'total_tokens', 'input_tokens', 'output_tokens', 'promptTokenCount', 'candidatesTokenCount', 'totalTokenCount', 'thoughtsTokenCount']) {
        if (Number.isFinite(usage?.[key])) tokenUsage[key] = usage[key];
    }
    if (Number.isFinite(usage?.completion_tokens_details?.reasoning_tokens)) tokenUsage.reasoning_tokens = usage.completion_tokens_details.reasoning_tokens;
    return {
        finishReason: typeof reason === 'string' ? reason : null,
        refusal,
        tokenUsage,
        responseType: raw === null ? 'null' : Array.isArray(raw) ? 'array' : typeof raw,
        responseKeys: raw && typeof raw === 'object' ? Object.keys(raw).slice(0, 30) : [],
        textLengths: Object.fromEntries(['content', 'response', 'text', 'output_text'].filter(key => typeof raw?.[key] === 'string').map(key => [key, raw[key].length])),
        metadataAvailable: Boolean(reason || refusal || usage),
    };
}

export function parseAnalysisResponse(raw) {
    const diagnostics = diagnoseAnalysisResponse(raw);
    console.debug('Scene Illustrator: analysis response metadata', diagnostics);
    const reason = diagnostics.finishReason;
    let message;
    let code;
    if (diagnostics.refusal || /^(content_filter|SAFETY|RECITATION|BLOCKLIST|PROHIBITED_CONTENT)$/i.test(reason || '')) {
        code = 'ANALYSIS_REFUSED';
        message = tr('The analysis model refused or the provider blocked the response.');
    } else if (/^(length|max_tokens|MAX_TOKENS|max_output_tokens)$/i.test(reason || '')) {
        code = 'ANALYSIS_TOKEN_LIMIT';
        message = tr('The analysis output reached the token limit. Increase the analysis token limit or shorten the context.');
    }
    try {
        if (message) throw new Error(message);
        return parseAnalysisContent(raw);
    } catch (error) {
        error.code = code || (raw && typeof raw === 'object' ? 'ANALYSIS_RESPONSE_FORMAT' : 'ANALYSIS_INVALID_CONTENT');
        error.diagnostics = diagnostics;
        if (!diagnostics.metadataAvailable) error.message += ' ' + tr('The upstream interface did not provide finish status or token usage; the cause cannot be confirmed.');
        console.warn('Scene Illustrator: analysis response diagnostic', { code: error.code, ...diagnostics });
        throw error;
    }
}

function parseAnalysisContent(raw, depth = 0) {
    if (depth > 6) throw new Error(tr('The analysis model did not return valid JSON.'));
    if (raw && typeof raw === 'object') {
        if (Object.hasOwn(raw, 'scenes') || Object.hasOwn(raw, 'characterUpdates')) return raw;
        // Unwrap known transport envelopes only, never arbitrary scene-shaped data.
        const content = [raw.choices?.[0]?.message?.content, raw.choices?.[0]?.text,
            raw.content, raw.response, raw.text, raw.output_text,
            Array.isArray(raw.output) ? raw.output.flatMap(item => item?.content ?? []) : undefined,
            raw.candidates?.[0]?.content?.parts?.map(part => ({ type: 'text', text: part.text }))]
            .find(value => typeof value === 'string' ? value.trim() : Array.isArray(value) ? value.some(block => ['text', 'output_text'].includes(block?.type) && block.text?.trim()) : value && typeof value === 'object');
        if (Array.isArray(content)) {
            const text = content.filter(block => ['text', 'output_text'].includes(block?.type) && typeof block.text === 'string').map(block => block.text).join('\n');
            if (text.trim()) return parseAnalysisContent(text, depth + 1);
        } else if (typeof content === 'string' || (content && typeof content === 'object')) {
            return parseAnalysisContent(content, depth + 1);
        }
        if (!Object.keys(raw).length) return raw;
        throw new Error(tr('The response contains no readable analysis text. The response format may be unsupported or its text is empty.'));
    }
    const text = String(raw ?? '').trim();
    if (!text) throw new Error(tr('The analysis model returned empty content.'));
    const unfenced = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    let parsed;
    try { parsed = JSON.parse(unfenced); } catch {
        const start = unfenced.indexOf('{');
        const end = unfenced.lastIndexOf('}');
        if (start < 0 || end <= start) throw new Error(tr('The analysis model did not return valid JSON.'));
        try { parsed = JSON.parse(unfenced.slice(start, end + 1)); }
        catch { throw new Error(tr('The analysis model did not return valid JSON.')); }
    }
    return parsed && (typeof parsed === 'object' || typeof parsed === 'string')
        ? parseAnalysisContent(parsed, depth + 1) : parsed;
}

export function validateAnalysis(data, paragraphCount, maxScenes = 3, grounding) {
    const errors = [];
    if (!data || !Array.isArray(data.scenes)) return [tr('The scenes array is missing.')];
    if (data.scenes.length < 1 || data.scenes.length > maxScenes) errors.push(tr('The scene count must be between 1 and {max}.', { max: maxScenes }));
    data.scenes.forEach((scene, index) => {
        const label = tr('Scene {number}', { number: index + 1 });
        if (!scene || typeof scene !== 'object' || Array.isArray(scene)) { errors.push(tr('{scene} must be an object.', { scene: label })); return; }
        if (!Number.isInteger(scene.paragraphIndex) || scene.paragraphIndex < 0 || scene.paragraphIndex >= paragraphCount) errors.push(tr('{scene} has an invalid paragraphIndex.', { scene: label }));
        if (!String(scene.directPrompt ?? '').trim()) errors.push(tr('{scene} has a direct prompt that is too short.', { scene: label }));
        if (!String(scene.booruPrompt ?? '').trim()) errors.push(tr('{scene} has a booru prompt that is too short.', { scene: label }));
        if (!String(scene.camera ?? '').trim()) errors.push(tr('{scene} is missing camera direction.', { scene: label }));
        if (!String(scene.anchorText ?? '').trim()) errors.push(tr('{scene} is missing a text anchor and could not be positioned automatically. Select a passage in the target message and analyze again, or use Manual mode to enter a prompt and choose the insertion paragraph.', { scene: label }));
        if (!Array.isArray(scene.visibleCharacters)) errors.push(tr('{scene} is missing visible character data.', { scene: label }));
        else if (scene.visibleCharacters.length > 1) errors.push(tr('{scene} must show at most one visible character. Reframe the scene to focus on one character and keep all others outside the frame.', { scene: label }));

    });
    // State-update evidence failures must not invalidate usable image prompts.
    if (grounding?.subjectName) {
        if (!Object.hasOwn(grounding.characters ?? {}, grounding.subjectName)) errors.push('The designated subject must exist in character state.');
        if (data.scenes.length !== 1 || data.scenes.some(scene => scene?.visibleCharacters?.length !== 1 || scene.visibleCharacters[0]?.name !== grounding.subjectName)) errors.push('Return exactly one scene whose sole visible character is the user-designated subject: ' + grounding.subjectName);
    }
    if (grounding?.characterFree && data.scenes.some(scene => scene?.visibleCharacters?.length)) errors.push(tr('Character-free scenes must not contain visible characters.'));
    return errors;
}

export function filterCharacterUpdates(updates, grounding) {
    const accepted = [];
    const warnings = [];
    for (const update of Array.isArray(updates) ? updates : []) {
        const errors = !update || typeof update !== 'object' || Array.isArray(update)
            ? ['Character update must be an object.']
            : validateCharacterGrounding({ characterUpdates: [update] }, { ...grounding, subjectName: '' });
        if (grounding.subjectName && update?.name !== grounding.subjectName) errors.push('Update only the user-designated subject: ' + grounding.subjectName);
        if (errors.length) warnings.push(tr('Skipped character update for {name}: {reason}', { name: update?.name || '?', reason: errors.join('\n') }));
        else accepted.push(update);
    }
    return { accepted, warnings };
}

export function validateCharacterGrounding(data, { characters = {}, sourceText = '', subjectName = '' } = {}) {
    const errors = [];
    if (subjectName) {
        if (!Object.hasOwn(characters, subjectName)) errors.push('The designated subject must exist in character state.');
        if (data.scenes?.length !== 1 || data.scenes.some(scene => scene.visibleCharacters?.length !== 1 || scene.visibleCharacters[0]?.name !== subjectName)) errors.push('Return exactly one scene whose sole visible character is the user-designated subject: ' + subjectName);
        if ((data.characterUpdates ?? []).some(update => update.name !== subjectName)) errors.push('Update only the user-designated subject: ' + subjectName);
    }
    const source = String(sourceText);
    const known = name => Object.hasOwn(characters, name);
    const updates = Array.isArray(data.characterUpdates) ? data.characterUpdates : [];
    const supportedNewNames = new Set();
    for (const update of updates) {
        const name = String(update?.name ?? '').trim();
        const evidence = update?.evidence ?? {};
        const fields = ['appearance', 'hair', 'clothing', 'condition', 'accessories'];
        let valid = true;
        if (!name) { errors.push('Character update has no name.'); continue; }
        if (!known(name) && !(name && source.includes(name) && evidence.name && source.includes(evidence.name) && evidence.name.includes(name))) {
            errors.push(`Unknown character "${name}" needs an explicit name and exact name evidence from the target passage; reuse an existing canonical name for aliases.`);
            valid = false;
        }
        for (const field of fields) {
            if (String(update[field] ?? '').trim() && !(typeof evidence[field] === 'string' && evidence[field].trim() && source.includes(evidence[field]))) {
                errors.push(`Character "${name}" ${field} needs an exact supporting quote from the target passage, or must be empty.`);
                valid = false;
            }
        }
        if (!known(name) && !fields.some(field => String(update[field] ?? '').trim())) {
            errors.push(`New character "${name}" has no supported visual facts.`);
            valid = false;
        }
        if (valid && !known(name)) supportedNewNames.add(name);
    }
    for (const scene of data.scenes ?? []) {
        for (const character of scene?.visibleCharacters ?? []) {
            const name = String(character?.name ?? '').trim();
            if (!known(name) && !supportedNewNames.has(name)) errors.push(`Visible character "${name}" must reuse a known canonical name or have a verified new-character update.`);
        }
    }
    return errors;
}

export function normalizeAnalysis(data, paragraphs, messageId) {
    const scenes = data.scenes.map((scene, index) => ({
        id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${index}`,
        title: String(scene.title || tr('Scene {number}', { number: index + 1 })).trim(), messageId,
        paragraphIndex: clampInteger(scene.paragraphIndex, 0, Math.max(0, paragraphs.length - 1), 0),
        anchorText: String(scene.anchorText || '').trim(), camera: String(scene.camera || '').trim(),
        anchorRecovered: scene.anchorRecovered === true,
        composition: String(scene.composition || '').trim(),
        visibleCharacters: Array.isArray(scene.visibleCharacters) ? scene.visibleCharacters : [],
        visibleObjects: Array.isArray(scene.visibleObjects) ? scene.visibleObjects : [], lighting: String(scene.lighting || '').trim(),
        directPrompt: String(scene.directPrompt || '').trim(), booruPrompt: String(scene.booruPrompt || '').trim(),
        negativePrompt: String(scene.negativePrompt || '').trim(), candidates: [], selectedUrl: '', status: 'ready',
    }));
    return { scenes, characterUpdates: data.characterUpdates ?? [] };
}

export function mergeCharacterUpdates(current, updates, grounding) {
    if (grounding) {
        const errors = validateCharacterGrounding({ scenes: [], characterUpdates: updates }, { ...grounding, subjectName: '', characters: current ?? {} });
        if (errors.length) throw new Error(errors.join('\n'));
    }
    const next = structuredClone(current ?? {});
    for (const update of updates ?? []) {
        const name = String(update.name ?? '').trim();
        if (!name) continue;
        const existing = normalizeCharacterState(next[name]);
        for (const key of ['appearance', 'hair', 'clothing', 'condition', 'accessories']) {
            if (!existing.locked?.[key] && String(update[key] ?? '').trim()) existing[key] = String(update[key]).trim();
        }
        existing.locked ??= {};
        next[name] = existing;
    }
    return next;
}

export function scenePrompt(scene, style) {
    return String(scene?.[PROMPT_STYLES[style] ?? PROMPT_STYLES.direct] ?? '').trim();
}

export function quoteSlashArgument(value) {
    return `"${String(value ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, ' ')}"`;
}

export function buildImagineCommand(prompt, negativePrompt = '') {
    const negative = String(negativePrompt ?? '').trim();
    return `/imagine quiet=true gallery=false${negative ? ` negative=${quoteSlashArgument(negative)}` : ''} ${quoteSlashArgument(prompt)}`;
}


export function composePromptPrefix(prefix, prompt) {
    const clean = value => String(value ?? '').trim().replace(/^,|,$/g, '').trim();
    const base = clean(prefix);
    const body = clean(prompt);
    if (!body) return base;
    if (!base || base === '{prompt}') return body;
    return base.includes('{prompt}') ? clean(base.replace('{prompt}', body)) : `${base}, ${body}`;
}

export function composeNegativePrompt(sceneNegative, globalNegative) {
    return [sceneNegative, globalNegative]
        .map(value => String(value ?? '').trim().replace(/^,|,$/g, '').trim())
        .filter(Boolean)
        .join(', ');
}
export function isTemporaryImageUrl(url) {
    const path = String(url ?? '').split(/[?#]/, 1)[0].replace(/^\//, '');
    return /^user\/images\/[^/]+$/i.test(path);
}

export function buildSceneMarkdown(scene) {
    const id = String(scene.id ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
    const title = String(scene.title || 'Scene image').replace(/[\]\\]/g, '');
    const url = String(scene.selectedUrl ?? '').trim();
    return `<!-- scene-illustrator:${id} -->\n![${title}](<${url}>)\n<!-- /scene-illustrator:${id} -->`;
}

export function hasSceneMarkdown(text, sceneId) {
    return String(text ?? '').includes(`<!-- scene-illustrator:${sceneId} -->`);
}

export function stripAllSceneMarkdown(text) {
    return String(text ?? '')
        .replace(/\n*<!-- scene-illustrator:[a-zA-Z0-9_-]+ -->[\s\S]*?<!-- \/scene-illustrator:[a-zA-Z0-9_-]+ -->\n*/g, '\n\n')
        .trim();
}
export function upsertSceneMarkdown(text, scene) {
    const id = String(scene.id ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const blockPattern = new RegExp(`\\n*<!-- scene-illustrator:${escaped} -->[\\s\\S]*?<!-- \\/scene-illustrator:${escaped} -->\\n*`, 'g');
    const cleanText = String(text ?? '').replace(blockPattern, '\n\n').trim();
    const paragraphs = cleanText ? cleanText.split(/\n\s*\n+/) : [];
    const index = Math.min(Math.max(0, Number(scene.paragraphIndex) || 0), Math.max(0, paragraphs.length - 1));
    paragraphs.splice(index + 1, 0, buildSceneMarkdown(scene));
    return paragraphs.join('\n\n');
}
export function findParagraphElement(container, scene, sourceParagraphs) {
    const blocks = [...container.children].filter(element => !element.classList.contains('scene-illustrator-inline'));
    const expected = sourceParagraphs[scene.paragraphIndex] ?? '';
    const anchor = scene.anchorText.trim();
    const byIndex = blocks[scene.paragraphIndex];
    if (byIndex && (!anchor || byIndex.textContent.includes(anchor) || expected.includes(anchor))) return { element: byIndex, fallback: false };
    const byAnchor = anchor ? blocks.find(element => element.textContent.includes(anchor)) : null;
    return { element: byAnchor ?? container.lastElementChild ?? container, fallback: !byAnchor };
}

function clampInteger(value, min, max, fallback) {
    const numeric = Number(value);
    return Number.isInteger(numeric) ? Math.min(max, Math.max(min, numeric)) : fallback;
}
