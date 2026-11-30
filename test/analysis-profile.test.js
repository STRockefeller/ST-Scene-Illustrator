import test from 'node:test';
import assert from 'node:assert/strict';
import { sendProfileAnalysis } from '../src/analysis-profile.js';

test('preset proxy credentials cannot leak into a profile without a proxy', async () => {
    let payload;
    const context = { ChatCompletionService: { processRequest: async request => {
        // Match ST: undefined request fields disappear before preset merging.
        const overrides = Object.fromEntries(Object.entries(request).filter(([, value]) => value !== undefined));
        payload = { reverse_proxy: 'https://preset-proxy.test', proxy_password: 'wrong-proxy-key', secret_id: 'preset-key', ...overrides };
        return {};
    } } };
    await sendProfileAnalysis({ context, profile: { model: 'deepseek-flash' }, api: { selected: 'openai', source: 'deepseek' }, prompt: [], maxTokens: 4000, presetName: 'Illustrator', proxies: [] });
    assert.equal(payload.reverse_proxy, '');
    assert.equal(payload.proxy_password, '');
    assert.equal(payload.secret_id, null);
    assert.equal(payload.chat_completion_source, 'deepseek');
    await sendProfileAnalysis({ context, profile: { model: 'deepseek-flash', 'secret-id': 'profile-key' }, api: { selected: 'openai', source: 'deepseek' }, prompt: [], maxTokens: 4000, presetName: 'Illustrator', proxies: [] });
    assert.equal(payload.secret_id, 'profile-key');
});

test('analysis preset overrides request options while preserving profile connection and messages', async () => {
    const profile = Object.freeze({ preset: 'Chat preset', model: 'analysis-model', proxy: 'Proxy', 'api-url': 'https://example.test', 'secret-id': 'secret-ref', 'prompt-post-processing': 'strict', instruct: 'Template' });
    const prompt = [{ role: 'system', content: 'Analyze only' }, { role: 'user', content: 'Scene' }];
    const signal = new AbortController().signal;
    let args;
    const result = { choices: [{ message: { content: '{}' } }], usage: { completion_tokens: 8 } };
    const service = { processRequest: async (...values) => { args = values; return result; } };
    const context = { ChatCompletionService: service, TextCompletionService: service };
    const jsonSchema = { name: 'scene_illustrator_characters', value: { type: 'object' } };
    const request = { context, profile, prompt, signal, maxTokens: 4000, presetName: 'Analysis preset', jsonSchema, proxies: [{ name: 'Proxy', url: 'https://proxy.test', password: 'proxy-ref' }] };
    assert.equal(await sendProfileAnalysis({ ...request, api: { selected: 'openai', source: 'custom' } }), result);
    assert.equal(args[0].messages, prompt);
    assert.equal(args[0].json_schema, jsonSchema);
    assert.equal(args[0].model, profile.model);
    assert.equal(args[0].custom_url, profile['api-url']);
    assert.equal(args[0].reverse_proxy, 'https://proxy.test');
    assert.deepEqual(args.slice(1), [{ presetName: 'Analysis preset' }, false, signal]);
    assert.equal(profile.preset, 'Chat preset');
    await sendProfileAnalysis({ ...request, api: { selected: 'textgenerationwebui', type: 'koboldcpp' }, prompt: 'formatted text' });
    assert.equal(args[0].prompt, 'formatted text');
    assert.equal(args[0].json_schema, undefined);
    assert.equal(args[0].api_server, profile['api-url']);
    assert.deepEqual(args[1], { presetName: 'Analysis preset', instructName: 'Template' });
});
