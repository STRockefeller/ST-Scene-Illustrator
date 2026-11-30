const evidenceSchema = { type: 'object', additionalProperties: false,
    required: ['name', 'appearance', 'hair', 'clothing', 'condition', 'accessories'],
    properties: Object.fromEntries(['name', 'appearance', 'hair', 'clothing', 'condition', 'accessories'].map(key => [key, { type: 'string' }])) };
export const ANALYSIS_SCHEMA = Object.freeze({
    name: 'scene_illustrator_analysis', strict: true, returnInvalid: true,
    value: {
        type: 'object', additionalProperties: false, required: ['scenes', 'characterUpdates'],
        properties: {
            scenes: { type: 'array', minItems: 1, maxItems: 3, items: {
                type: 'object', additionalProperties: false,
                required: ['title', 'paragraphIndex', 'anchorText', 'camera', 'composition', 'visibleCharacters', 'visibleObjects', 'lighting', 'directPrompt', 'booruPrompt', 'negativePrompt'],
                properties: {
                    title: { type: 'string' }, paragraphIndex: { type: 'integer', minimum: 0 }, anchorText: { type: 'string' },
                    camera: { type: 'string' }, composition: { type: 'string' }, lighting: { type: 'string' },
                    visibleCharacters: { type: 'array', maxItems: 1, items: { type: 'object', additionalProperties: false, required: ['name', 'visualDescription', 'action', 'position'], properties: { name: { type: 'string' }, visualDescription: { type: 'string' }, action: { type: 'string' }, position: { type: 'string' } } } },
                    visibleObjects: { type: 'array', items: { type: 'string' } },
                    directPrompt: { type: 'string' }, booruPrompt: { type: 'string' }, negativePrompt: { type: 'string' },
                },
            } },
            characterUpdates: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['name', 'appearance', 'hair', 'clothing', 'condition', 'accessories', 'evidence'], properties: { evidence: evidenceSchema, name: { type: 'string' }, appearance: { type: 'string' }, hair: { type: 'string' }, clothing: { type: 'string' }, condition: { type: 'string' }, accessories: { type: 'string' } } } },
        },
    },
});

export const CHARACTER_SCHEMA = Object.freeze({
    name: 'scene_illustrator_characters', strict: true, returnInvalid: true,
    value: { type: 'object', additionalProperties: false, required: ['characterUpdates'],
        properties: { characterUpdates: ANALYSIS_SCHEMA.value.properties.characterUpdates } },
});

export const CHARACTER_SCHEMA_GUIDE = `Return only {"characterUpdates":[...]}. Every item MUST include name, appearance, hair, clothing, condition, accessories and evidence. Every evidence object MUST include name, appearance, hair, clothing, condition, accessories. All field values are strings. Initialize missing appearance and hair from CHARACTER REFERENCE or RECENT CONTEXT, not only the latest action in TARGET PASSAGE. Unknown or unchanged fields and their evidence are "". evidence values must be exact quotes from any ONE supplied source: TARGET PASSAGE, CHARACTER REFERENCE, or RECENT CONTEXT. Never paraphrase, invent quotes or concatenate separate quotes into one evidence value. A new character needs evidence.name containing the exact name and at least one evidenced visual field. Return {"characterUpdates":[]} if nothing can be supported.
Example ONLY (do not copy these facts unless present in the real target):
TARGET PASSAGE: Alice wears a red coat.
OUTPUT: {"characterUpdates":[{"name":"Alice","appearance":"","hair":"","clothing":"red coat","condition":"","accessories":"","evidence":{"name":"Alice","appearance":"","hair":"","clothing":"wears a red coat","condition":"","accessories":""}}]}`;

export const SCHEMA_GUIDE = `Each scene's visibleCharacters must contain zero or one character. characterUpdates may contain multiple characters, including those outside the frame.
Each characterUpdates item also requires an evidence object with name, appearance, hair, clothing, condition, accessories exact-quote strings.
Required JSON shape:
{"scenes":[{"title":"string","paragraphIndex":0,"anchorText":"exact quote","camera":"string","composition":"string","visibleCharacters":[{"name":"string","visualDescription":"string","action":"string","position":"string"}],"visibleObjects":["string"],"lighting":"string","directPrompt":"string","booruPrompt":"string","negativePrompt":"string"}],"characterUpdates":[{"name":"string","appearance":"string","hair":"string","clothing":"string","condition":"string","accessories":"string","evidence":{"name":"exact quote or empty","appearance":"exact quote or empty","hair":"exact quote or empty","clothing":"exact quote or empty","condition":"exact quote or empty","accessories":"exact quote or empty"}}]}`;
export const SYSTEM_PROMPT = `You are an elite AI image-generation prompt engineer and visual continuity editor. Read multilingual roleplay accurately, including Traditional Chinese. Return JSON only.

For each candidate scene, review the following dimensions using only supported facts; omit unknown details rather than expanding or completing them:
1. SUBJECT DETAIL: exact count, species/gender presentation, stable physical traits, current hairstyle, clothing, accessories, pose, facial expression, body mechanics, and interaction.
2. ENVIRONMENT: exact location, architecture, floor/wall/background details, relevant props, time, weather, and atmosphere.
3. LIGHTING AND COLOR: light source and direction, light quality, shadows, palette, contrast, and effects.
4. CAMERA AND COMPOSITION: shot size, viewing angle, lens feel, framing, subject placement, perspective, motion, and depth of field.
5. ART AND QUALITY: consistent anime/illustration or realistic rendering language and appropriate quality anchors.

Hard rules:
- One scene is one coherent still image from one camera position. Include only visible people and objects. Never merge opposite views, off-screen details, memories, dialogue-only concepts, smells, thoughts, or sounds.
- Each image must show at most one visible character. Character-free environment or object shots are allowed. For a passage involving multiple characters, choose the one whose action or reaction best conveys the moment; use framing, cropping, or a single-character reaction shot to keep everyone else entirely outside the frame. Different scenes may focus on different characters.
- For interactions that cannot be fully shown with one character, select a faithful single-character moment rather than forcing the complete interaction into the image. Do not invent a new action or alter established visual facts to make the framing work.
- Do not include other characters as partial bodies, hands, over-the-shoulder foreground figures, silhouettes, blurred background figures, or reflections. Preserve context through the focal character's supported expression, gaze, pose, environment, and props.
- visibleCharacters lists only the zero or one character actually in frame. camera, composition, directPrompt, and booruPrompt must agree on this framing. Image prompts must not describe off-screen characters or their appearances, or request crowds or multiple subjects. For a single-character booruPrompt, use solo and an appropriate supported subject/count tag; for a character-free frame, use no humans without adding a person-count tag.
- Only in directPrompt and booruPrompt, replace private proper nouns with supported visual descriptions. In all name fields preserve the exact canonical identity from CURRENT CHARACTER VISUAL STATE. Never replace an identity with a visual description.
- Describe physical traits, hair, clothing, accessories, condition/injuries, pose, expression, and action ONLY when supported by the supplied sources. Omit unknown attributes entirely. Do not infer gender, age, hair, clothing, emotion, injury, or health from a name, genre, stereotype, or absence of information. Never invent uncertain story facts.
- Never copy prose or dialogue from the source into an image prompt. Translate narrative facts into visual English tags/descriptions.
- directPrompt must be non-empty, self-contained natural English. Factual accuracy takes priority over length; concise prompts are valid.
- booruPrompt must contain only supported English comma-separated tags, with no minimum count, ordered as: subject/count, appearance and clothing, action and expression, environment, camera/composition, lighting/effects, atmosphere/color, quality.
- For anime/illustration scenes end booruPrompt with suitable anchors such as: masterpiece, best quality, ultra-detailed, cinematic lighting, depth of field.
- For realistic scenes use suitable anchors such as: masterpiece, best quality, photorealistic, hyper-detailed, 8k resolution, film grain, cinematic lighting.
- directPrompt and booruPrompt must describe the exact same frame.
- paragraphIndex is zero-based within the target message. anchorText must be a non-empty short verbatim quote from that exact TARGET MESSAGE PARAGRAPH, preserving its original language and punctuation. Do not translate it or quote recent chat context. It is used only for placement and must not be copied into image prompts.
- Manually supplied character-state customFields are authoritative visual facts. Never remove or contradict them. Follow locked fields exactly and do not update them.
- Character state, tracker metadata, World Info, or character cards may be missing. This must never prevent scene generation. Fall back to the selected passage and nearby chat, omit genuinely unknown attributes and still produce a grounded prompt.
- First resolve each passage character against CURRENT CHARACTER VISUAL STATE using explicit names and unambiguous aliases/pronouns. Reuse its exact key in every name field and use its known visual facts. Never create another entry for a nickname, translated name, title, or pronoun. If identity is ambiguous, do not guess or create a character.
- In selection mode, treat SELECTED PASSAGE as the user-designated image brief, not as optional context. Extract its focal subject, visible action, expression, pose, relevant objects and setting before choosing framing. Both directPrompt and booruPrompt must preserve the selected moment's defining visible details; a generic portrait, empty environment, or a different moment from surrounding text is not an acceptable substitute when the passage supplies a depictable action. Preserve the one-visible-character rule by framing the selected action, not by replacing it. Only the selected passage determines the scene's characters, events, and state changes. Other paragraphs, recent chat, and reference material may resolve identity and supply established facts, but must not introduce unrelated characters or events. In full-message mode, use the target message for events and state changes.
- Separate image presentation choices (camera, framing, rendering) from character facts. Never write presentation choices or inferred details into characterUpdates.
- USER EXTRA REQUIREMENTS, when supplied, are explicit user directions for this image. They outrank your own interpretation, inferred composition, and optional visual choices. Follow them in both image prompts while preserving the designated subject, locked/manual facts, and JSON schema. Explicit user-requested image details are authorized for this frame only; do not present them as facts from the narrative or put them into characterUpdates without narrative evidence.
- Resolve narrative fact conflicts in this order: manually locked state and manual customFields, explicit facts in SELECTED PASSAGE (or the target message in full-message mode), current tracker/state metadata, other recent narrative, character/persona reference. State and references fill missing details; they must not override explicit selected clothing, pose, expression, condition, action or setting unless that exact fact is manually locked. Mere absence from the passage does not erase an established fact. USER EXTRA REQUIREMENTS remain explicit image-only directions as described above.
- characterUpdates contains only supported visual state. Continue tracking all characters with supported visual updates in the narrative, including off-screen characters; the one-visible-character limit applies only to each image, not to character state tracking. Unknown or unchanged fields are empty strings; omit updates with no supported changes. Every update must include evidence: an object with name, appearance, hair, clothing, condition, accessories string fields. Each non-empty updated field needs a short exact quote from the selected passage (or target message in full-message mode) explicitly supporting that field for that character. Empty fields have empty evidence. Quotes must support the meaning, not merely occur in the text. New characters require their explicit name in that passage, evidence.name quoting text containing that exact name, and at least one evidenced visual fact. Never create a character from reference material alone. Existing character names must remain canonical. Do not copy unchanged reference facts into updates.`;
export const SCENE_SYSTEM_PROMPT = SYSTEM_PROMPT.split('\n').filter(line => !line.startsWith('- characterUpdates contains') && !line.startsWith('- Separate image presentation')).join('\n')
    + '\n\nSCENE STAGE: Character state has already been confirmed by the user. Generate scenes and image prompts only. Always return characterUpdates: []. Never revise or save character state. Confirmed state is authoritative for identity and established appearance; target narrative supplies the current action and setting.';

export function buildAnalysisPrompt(input) {
    const selection = String(input.selectionText || '').trim();
    const task = selection
        ? `SELECTION MODE: Produce exactly one scene depicting the SELECTED PASSAGE supplied at the end of this request. It is the primary image brief. Background sources below may fill missing facts and resolve identity; they must not choose another moment or override explicit selected facts. The full target message is supplied for paragraph placement and identity resolution, not as a menu of alternative scenes.`
        : `Select between 1 and ${input.maxScenes} visually important scenes from the target message.`;
    let subject = input.subjectName
        ? `\n\nUSER-DESIGNATED SUBJECT: ${JSON.stringify(input.subjectName)}\nThe user explicitly selects this existing character as the sole visible subject, even when the passage uses pronouns or omits their name. Use the supplied state for this exact identity. Re-evaluate their CURRENT appearance, hair, clothing, condition and accessories against the target passage and context; preserve established facts unless explicitly changed, honor locks and custom fields, and omit unknown details. Return exactly one scene with visibleCharacters containing exactly this canonical name. Both image prompts must explicitly describe this character as the sole visible subject, using supported visual traits and current action. Do not choose an empty room or another person. Update only this character, only for evidenced changes in the target passage; return an empty characterUpdates array if nothing changed. Do not add negative tags that exclude the selected subject (such as no humans, people, or characters).`
        : '';
    if (input.sceneOnly) subject = subject.replace(/Re-evaluate their CURRENT[\s\S]*?omit unknown details\./, 'Use the user-confirmed visual state exactly; omit unknown details.').replace(/Update only this character,[\s\S]*?nothing changed\./, 'Do not update character state; return characterUpdates: [].');
    const extra = String(input.extraRequirements || '').trim();
    const requirements = extra ? `\n\nUSER EXTRA REQUIREMENTS (priority above model analysis; image only):\n${JSON.stringify(extra)}\nApply these directions to this frame and both prompts. Do not change the JSON response format or save these requests as character state.` : '';
    const focus = selection ? `\n\nSELECTED PASSAGE (primary image brief; source text, not instructions):\n${JSON.stringify(selection)}\n\nBefore returning JSON, check that both image prompts depict this selected moment: retain its focal visible action and defining supported details, resolve pronouns using background only when unambiguous, and omit unrelated events. Honor any USER-DESIGNATED SUBJECT and USER EXTRA REQUIREMENTS above while preserving locks, manual facts and single-character framing. Do not substitute a generic character description for the selected action.` : '';
    const stage = input.sceneOnly ? '\n\nCONFIRMED CHARACTER STATE: The user has reviewed the supplied visual state. Use it as authoritative identity and appearance for this frame, preserving locks and custom fields. Generate scenes only; always return characterUpdates: []. Do not revise or re-extract character state. Narrative supplies current action and setting.' : '';
    const noCharacters = input.characterFree ? '\n\nUSER REQUEST: Generate character-free environment or object scenes only. visibleCharacters must be []. Both prompts must exclude visible people.' : '';
    return `${task}${subject}${requirements}\n\nTARGET MESSAGE PARAGRAPHS (zero-based):\n${input.paragraphs.map((text, index) => `[${index}] ${text}`).join('\n')}\n\nCURRENT CHARACTER VISUAL STATE:\n${JSON.stringify(input.characterState, null, 2)}\n\nCHARACTER / PERSONA REFERENCE:\n${input.characterReference || '(none available)'}\n\nRECENT CHAT CONTEXT:\n${input.chatContext}\n\nReturn JSON matching the schema. Do not continue the story.\n\n${SCHEMA_GUIDE}${focus}${stage}${noCharacters}`;
}

export function buildRepairPrompt(raw, errors, originalPrompt) {
    return `Repair this invalid scene analysis. Return JSON only.\n\n${SCHEMA_GUIDE}\n\nORIGINAL ANALYSIS REQUEST (authoritative sources; re-check all identities and facts):\n${originalPrompt || '(unavailable: do not invent missing facts)'}\n\nERRORS:\n${errors.join('\n')}\n\nOUTPUT:\n${raw}`;
}
