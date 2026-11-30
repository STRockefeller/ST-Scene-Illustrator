# Scene Illustrator for SillyTavern

[English](../README.md) | **繁體中文**

一個以「場景理解與視覺連續性」為核心的 SillyTavern 1.18.0+ 圖像生成 extension。它沿用官方 Image Generation 的 ComfyUI、Automatic1111、Google、OpenAI 等後端設定，補上場景挑選、角色外觀狀態、提示詞檢查、多張候選與段落內嵌。

## 安裝

1. 確認 SillyTavern 已更新至 1.18.0 或更新版本。
2. 將本 repository 放到 `SillyTavern/data/<你的使用者>/extensions/scene-illustrator`，或把 Git repository URL 貼進「Extensions → Install Extension」。
3. 重新載入 SillyTavern。
4. 在官方 Image Generation 面板設定並測試 ComfyUI 或其他圖像後端。
5. 在 Scene Illustrator 設定中選擇分析模型、提示詞風格與候選數量。

## 使用方式

- AI 訊息的動作選單會出現魔杖按鈕；按下後分析該回應的 1–3 個場景。
- 在訊息中反白文字後，按「依選取內容生成」建立單一場景。
- 訊息魔杖、框選生成、`/scene-analyze` 與工作台「重新分析」一律先進入角色確認。選既有角色可檢查、編輯狀態後直接按箭頭分析場景；也可按放大鏡讓 AI 提出角色更新，再確認。自動主體可包含多位已知角色供場景挑選；「無角色」用於環境或物件。角色鎖定欄位不可改動，自訂欄位保留。第二階段只產生場景與 Prompt，不更新角色狀態；兩階段成功後才儲存確認的狀態。按叉號或 Esc 可取消。
- 在 extension 設定面板按「完全手動」，或使用 `/scene-image your prompt`。
- 工作台會先展示 direct 與 booru prompt。編輯確認後才會依序呼叫官方 `/imagine`。
- 每個場景選定一張候選圖，再按「插入已選圖片」。選中圖會歸檔到角色 Gallery，並以帶識別標記的 Markdown 寫入原回應；編輯回應時可直接看見和調整圖片連結。未選候選的暫存檔會自動刪除。

## 分析模型

- 「目前聊天模型」使用 SillyTavern 原生 structured generation。
- 「Connection Profile」可使用獨立的 Chat Completion 或 Text Completion profile；金鑰仍由 SillyTavern 管理。
- 選擇 Connection Profile 後，可在「分析專用 Preset」獨立選擇同類型的生成參數預設。預設沿用 Profile 的 Preset；指定後只影響分析請求，不切換聊天的 Preset，也不修改 Profile。分析輸出 token 上限仍由擴充功能設定決定。若 Preset 被刪除或切換為不同 API 類型的 Profile，請重新選擇。
- 無效、過短或格式錯誤的分析結果會自動修復一次，仍不合格則停止而不送出圖像請求。
- 第一階段提供完整角色 JSON schema 與原文引用範例。角色狀態更新逐筆驗證；缺少 `evidence`、格式錯誤或證據不足時，保留已合格的更新，自動修復重試一次。仍有問題的更新整筆跳過並保留明確警告，不阻擋進入場景分析；取消不會觸發重試。第二階段不更新角色狀態，場景格式、可見角色數與使用者指定主體仍須通過驗證。

## 缺少文字錨點時怎麼辦？

文字錨點是分析模型從原文引用、用來定位插圖的短句。若模型漏填，但段落編號有效，extension 會直接從該段原文補上，不必重新呼叫模型。工作台會顯示提醒；插入圖片前請確認「插入段落」，0 代表第一段。

若段落編號也無效且自動修復後仍失敗，請在目標訊息中反白想畫的文字後重新分析；也可使用「完全手動」或 `/scene-image your prompt`，自行填寫提示詞與插入段落。這個錯誤發生在文字分析階段，不需要調整圖像後端設定。

## 角色狀態

在第一步的主體選單選好既有角色後，放大鏡會改為「分析該角色的最新狀態」。請求會明確附上該角色的既有狀態，並限制只更新同一個標準名稱；原文以代名詞稱呼時，也以使用者選擇確認身分。無變化的欄位沿用舊值，鎖定與自訂欄位保留。檢查分析結果後按箭頭進入場景分析，成功後才儲存角色狀態。

角色確認階段會從目標段落、角色卡與近期對話擷取有原文依據的初始外觀及狀態，不只擷取最新動作。目標敘事的明確變化優先於舊設定，鎖定與手動自訂事實仍保留。引用須逐字存在於其中一個來源；不能拼接不同來源作為單一證據。沒有提供的外觀仍留白。

extension 會在聊天 metadata 維護髮型、衣著、傷勢、配件等視覺快照。設定面板的「角色狀態」可在 AI 分析前手動新增角色，也可為每位角色新增任意自訂欄位、重新命名、刪除或鎖定資訊。重設後，下次分析會從角色卡、persona、tracker metadata、畫面上可見的 tracker 文字、啟用的 World Info 與目標訊息前文重建。角色狀態缺失或損壞不會阻止場景生成。

## Slash commands

- `/scene-image [prompt]`：開啟手動工作台。
- `/scene-analyze`：分析最近一則 AI 回應。

## 開發與測試

```powershell
node --check index.js
node --test
```

目前的自動測試涵蓋中英文段落、JSON 修復解析、過短提示詞、手動角色與自訂欄位、損壞狀態 fallback、長對話／tracker context、角色欄位鎖定、slash command escaping、設定 migration，以及鏡頭可見性規則。

## 已知界線

- 同一場景的候選圖會以同一份凍結 Prompt 並行批次提交；不同場景仍依序處理，避免一次塞入過多工作。
- 「取消後續生成」會停止後續場景；已提交的同場景批次可由官方 Image Generation 的取消提示停止。
- 新圖片直接存在回應 Markdown 中；手動刪除 Markdown 圖片後，metadata 仍保留時會暫時用相容模式顯示，直到下次重新儲存場景。

## 授權

本專案採用 [MIT License](../LICENSE) 授權。
