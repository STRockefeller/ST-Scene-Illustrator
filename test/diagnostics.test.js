import test from 'node:test';
import assert from 'node:assert/strict';
import { diagnoseAnalysisResponse, parseAnalysisResponse } from '../src/core.js';

test('empty primary text does not hide a valid alternate response', () => {
    assert.deepEqual(parseAnalysisResponse({ content: '', response: '{"scenes":[]}' }), { scenes: [] });
    assert.deepEqual(parseAnalysisResponse({ content: [{ type: 'thinking', text: 'private' }], response: '{"scenes":[]}' }), { scenes: [] });
});

test('token exhaustion is identified even when partial text exists', () => {
    const raw = { choices: [{ finish_reason: 'length', message: { content: '{' } }], usage: { completion_tokens: 4000, completion_tokens_details: { reasoning_tokens: 3900 } } };
    assert.throws(() => parseAnalysisResponse(raw), error => error.code === 'ANALYSIS_TOKEN_LIMIT' && error.diagnostics.tokenUsage.reasoning_tokens === 3900);
});

test('explicit refusals and provider safety blocks are distinguished from empty output', () => {
    for (const raw of [
        { choices: [{ message: { content: null, refusal: 'private refusal text' } }] },
        { candidates: [{ finishReason: 'SAFETY' }] },
        { output: [{ content: [{ type: 'refusal', refusal: 'private' }] }] },
    ]) assert.throws(() => parseAnalysisResponse(raw), error => error.code === 'ANALYSIS_REFUSED');
});

test('unknown envelopes report extraction failure without exposing their values', () => {
    const raw = { secret: 'do not log', strangeResponse: 'private narrative' };
    assert.throws(() => parseAnalysisResponse(raw), error => error.code === 'ANALYSIS_RESPONSE_FORMAT' && !error.message.includes('private narrative'));
    assert.equal(JSON.stringify(diagnoseAnalysisResponse(raw)).includes('do not log'), false);
    assert.throws(() => parseAnalysisResponse(''), error => error.diagnostics.metadataAvailable === false);
});

test('supported block formats extract only visible output text', () => {
    const text = JSON.stringify({ scenes: [] });
    for (const raw of [
        { output: [{ content: [{ type: 'output_text', text }] }] },
        { candidates: [{ content: { parts: [{ text }] } }] },
        { content: [{ type: 'thinking', text: 'hidden' }, { type: 'text', text }] },
    ]) assert.deepEqual(parseAnalysisResponse(raw), { scenes: [] });
});
