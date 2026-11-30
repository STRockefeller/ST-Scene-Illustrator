const ZH_TW = {
    'The analysis model refused or the provider blocked the response.': '分析模型拒絕回應，或供應商封鎖了回應。',
    'The analysis output reached the token limit. Increase the analysis token limit or shorten the context.': '分析輸出已達 token 上限。請提高分析 token 上限或縮短上下文。',
    'The upstream interface did not provide finish status or token usage; the cause cannot be confirmed.': '上游介面未提供結束狀態或 token 用量，無法確認實際原因。',
    'The response contains no readable analysis text. The response format may be unsupported or its text is empty.': '回應中找不到可讀取的分析文字：可能是程式尚未支援此回應格式，或文字欄位為空。',
    'Extra requirements (optional)': '額外要求（選填，優先於 AI 自行判讀）',
    'e.g. close-up, looking at the camera': '例如：臉部特寫、看向鏡頭',
    '{scene} must be an object.': '{scene} 必須是場景物件。',
    'Working…': '處理中…',
    'Generating images…': '正在生成圖片…',
    'Cancel task': '取消工作',
    'Canceling… Waiting for the current request to finish.': '正在取消…請稍候目前請求結束。',
    'Subject for reanalysis': '重新分析的指定角色',
    'Automatic subject': '自動判斷角色',
    'Add / edit character state': '新增／編輯角色狀態',
    'Reanalyze scene': '重新分析此場景',
    'Selected character becomes the sole subject. Unknown details remain omitted.': '指定角色將成為唯一主體；沒有依據的細節仍會省略。新增角色後，請在選單中選取。',
    'The selected character no longer exists.': '指定角色已不存在，請重新選擇。',
    'Scene reanalyzed. Previous candidates were cleared.': '場景已重新分析，舊候選圖已清除。',
    'Scene Illustrator': 'Scene Illustrator（場景圖像生成）',
    'Enable extension': '啟用 extension',
    'Analysis model': '分析模型', 'Current chat model': '目前聊天模型', 'Select a profile': '請選擇',
    'Default prompt style': '預設提示詞風格', 'Direct description': '直接描述',
    'Candidates per scene': '每場景候選數', 'Maximum scenes': '最多場景數', 'Context messages': '上下文訊息數',
    'Manual mode': '完全手動', 'Character state': '角色狀態', 'Export settings': '匯出設定', 'Import settings': '匯入設定',
    'Image generation uses the official Image Generation settings. Configure ComfyUI or another backend in the official panel first.': '圖片生成沿用官方 Image Generation 設定。請先在官方面板完成 ComfyUI 或其他後端設定。',
    'Open the Scene Illustrator manual workbench. You can provide a prompt after the command.': '開啟 Scene Illustrator 手動生成工作台。可直接在命令後提供 prompt。',
    'Analyze the latest AI response and open the scene workbench.': '分析最近一則 AI 回應並開啟場景工作台。',
    'Generate an image for the selected passage': '為選取段落生成圖片', 'Analyze scenes and generate images': '分析場景並生成圖片',
    'A scene job is already in progress.': '已有場景工作正在進行。', 'A job is already in progress.': '已有工作正在進行。',
    'The target message could not be found.': '找不到目標訊息。', 'The target message has no text to analyze.': '目標訊息沒有可分析文字。',
    'Analyzing scenes and character state…': '正在分析場景與角色狀態…', 'Scene analysis failed': '場景分析失敗',
    'Select a Connection Profile first.': '請先選擇 Connection Profile。',
    'Scene image workbench': '場景圖像工作台', 'Close': '關閉', 'Cancel remaining generation': '取消後續生成',
    'Generate candidates': '生成候選圖', 'Insert selected images': '插入已選圖片', 'Generate this scene': '生成此場景',
    'Insert after paragraph': '插入段落', 'Prompt style': '提示詞風格', 'Direct description prompt': '直接描述 prompt',
    'Fixed prompt sent to the image model': '實際送入圖像模型的固定 Prompt', '(empty)': '（空白）',
    'Select at least one scene.': '請至少勾選一個場景。', 'Official Image Generation settings could not be found.': '找不到官方 Image Generation 設定。',
    'Batch generating {title}: {count} candidates use the same fixed prompt (total progress {done}/{total})': '正在批次生成 {title}：{count} 張候選使用同一份固定 Prompt（總進度 {done}/{total}）',
    'Batch generation returned no images.': '批次生成沒有回傳圖片。', '{title}: {count} candidates failed; the remaining candidates were kept.': '{title} 有 {count} 張生成失敗，其餘候選已保留。',
    'Complete. Generated {count} candidates. Candidates for the same scene used the same fixed prompt shown above.': '完成，共生成 {count} 張候選圖；同一場景的候選均使用畫面上顯示的同一份固定 Prompt。',
    'Remaining generation canceled.': '已取消後續生成。', 'Generation stopped: {error}': '生成中止：{error}', 'Image generation failed': '圖片生成失敗',
    'Official Image Generation returned no image URL. Make sure it is enabled and its backend is configured.': '官方 Image Generation 未回傳圖片 URL。請確認已啟用並完成後端設定。',
    'Select candidate {number}': '選擇候選圖 {number}', '{title} candidate {number}': '{title} 候選圖 {number}',
    'Select an image for at least one scene first.': '請先為至少一個場景選擇圖片。', 'The target message no longer exists.': '目標訊息已不存在。',
    "The current character's Gallery folder could not be found.": '找不到目前角色的 Gallery 資料夾。', 'Archiving selected images to the character Gallery…': '正在將選定圖片歸檔至角色 Gallery…',
    '{count} temporary candidate files could not be deleted.': '{count} 個候選暫存檔無法刪除。', 'Inserted {count} images and archived them to the “{folder}” Gallery.': '已插入 {count} 張圖片並歸檔至「{folder}」Gallery。',
    'Archiving failed: {error}': '歸檔失敗：{error}', 'Image archiving failed': '圖片歸檔失敗', 'Could not read candidate image: {status}': '無法讀取候選圖片：{status}',
    'Could not save the image to the Gallery.': '無法將圖片存入 Gallery。', 'Could not delete candidate image: {status}': '刪除候選圖片失敗：{status}', 'Scene image': '場景圖片',
    'The original paragraph changed, so the image was placed at the end of the message. Click the image to reposition it.': '原段落已變更，圖片暫時放在訊息末尾。點擊圖片可重新定位。',
    'The current chat has no message where an image can be inserted.': '目前聊天沒有可插入圖片的訊息。', 'Manual scene': '手動場景',
    'Character appearance state': '角色外觀狀態', 'Add characters and custom state fields manually. Locked fields will not be overwritten by later AI analysis; custom fields are treated as user-provided by default.': '可手動新增角色與任意狀態欄位。勾選鎖定後，後續 AI 分析不會覆寫固定欄位；自訂欄位預設視為使用者指定資訊。',
    'Add character': '新增角色', 'Reset all / rebuild next time': '全部重設／下次重建', 'Save': '儲存', 'New character': '新角色',
    'Reset complete. Add characters manually or let the next analysis rebuild them from available context.': '已重設；你可以手動新增角色，或讓下次分析從可用上下文重建。',
    'Character state saved.': '角色狀態已儲存。', 'Could not save character state': '無法儲存角色狀態', 'Character name': '角色名稱', 'Delete character': '刪除角色',
    'Add custom field': '新增自訂欄位', 'Appearance': '外觀', 'Hair': '髮型', 'Clothing': '衣著', 'Condition / injuries': '狀態／傷勢', 'Accessories': '配件', 'Lock': '鎖定',
    'Field name, e.g. volleyball position': '欄位名稱，例如：排球隊位置', 'State value': '狀態內容', 'Delete field': '刪除欄位',
    'Character name cannot be blank.': '角色名稱不能是空白。', 'Character name “{name}” is duplicated.': '角色名稱「{name}」重複。',
    'No character state yet. Click “Add character” to create one now; you do not need to wait for AI analysis.': '尚無角色狀態。你可以立即按「新增角色」手動建立，不必等待 AI 分析。',
    'Settings imported.': '設定已匯入。', 'Settings import failed': '設定匯入失敗',
    'The analysis model returned empty content.': '分析模型回傳空白內容。', 'The analysis model did not return valid JSON.': '分析模型未回傳有效 JSON。',
    'The scenes array is missing.': '缺少 scenes 陣列。', 'The scene count must be between 1 and {max}.': '場景數必須介於 1 與 {max}。', 'Scene {number}': '場景 {number}',
    '{scene} has an invalid paragraphIndex.': '{scene} 的 paragraphIndex 無效。', '{scene} has a direct prompt that is too short.': '{scene} 的 direct prompt 過短。',
    '{scene} has a booru prompt that is too short.': '{scene} 的 booru prompt 過短。', '{scene} is missing camera direction.': '{scene} 缺少鏡頭方向。',
    '{scene} is missing a text anchor and could not be positioned automatically. Select a passage in the target message and analyze again, or use Manual mode to enter a prompt and choose the insertion paragraph.': '{scene} 缺少文字錨點，且無法自動定位。請在目標訊息中反白一段文字後重新分析，或使用「完全手動」輸入提示詞並指定插入段落。',
    'The model omitted the text anchor, so it was restored from the source paragraph. Check “Insert after paragraph” before inserting images (0 is the first paragraph).': '模型未提供文字錨點，已從原文段落自動補上。插入圖片前請確認「插入段落」（0 代表第一段）。',
    '{scene} is missing visible character data.': '{scene} 缺少可見角色資料。',
    '{scene} must show at most one visible character. Reframe the scene to focus on one character and keep all others outside the frame.': '{scene} 最多只能有一名可見角色。請重新取景，聚焦其中一人，並讓其他角色完全留在畫面外。',
};

export function getUiLocale() {
    const locale = globalThis.localStorage?.getItem('language') || globalThis.document?.documentElement?.lang || globalThis.navigator?.language || 'en';
    return /^zh(?:-|_)tw$/i.test(String(locale)) ? 'zh-TW' : 'en';
}

export function tr(message, values = {}) {
    const template = getUiLocale() === 'zh-TW' ? (ZH_TW[message] ?? message) : message;
    return template.replace(/\{(\w+)\}/g, (match, key) => Object.hasOwn(values, key) ? String(values[key]) : match);
}

export function localizeSettings(root) {
    root?.querySelectorAll('[data-si-i18n]').forEach(element => { element.textContent = tr(element.dataset.siI18n); });
}
