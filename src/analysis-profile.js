// Send a preset override directly through ST's request services, without selecting
// a global preset or editing the saved Connection Profile.
export function sendProfileAnalysis({ context, profile, api, prompt, maxTokens, presetName, signal, proxies, jsonSchema }) {
    const proxy = proxies.find(item => item.name === profile.proxy);
    const options = { presetName };
    if (api.selected === 'openai') {
        const request = {
            stream: false, messages: prompt, max_tokens: maxTokens,
            model: profile.model, chat_completion_source: api.source,
            secret_id: profile['secret-id'] || null, custom_url: profile['api-url'],
            // Undefined fields are removed by ST before merging the preset.
            // Explicit blanks prevent a preset from supplying its own proxy/key.
            reverse_proxy: proxy?.url || '', proxy_password: proxy?.password || '',
            custom_prompt_post_processing: profile['prompt-post-processing'],
        };
        if (jsonSchema) request.json_schema = jsonSchema;
        for (const key of ['vertexai_region', 'zai_endpoint', 'siliconflow_endpoint', 'minimax_endpoint', 'pollinations_endpoint']) request[key] = profile['api-url'];
        return context.ChatCompletionService.processRequest(request, options, false, signal);
    }
    if (api.selected === 'textgenerationwebui') {
        return context.TextCompletionService.processRequest({
            stream: false, prompt, max_tokens: maxTokens, model: profile.model,
            api_type: api.type, api_server: profile['api-url'], secret_id: profile['secret-id'],
        }, { ...options, instructName: profile.instruct }, false, signal);
    }
    throw new Error('Unsupported Connection Profile API');
}
