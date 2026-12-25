# 今日伸展台：投稿、二選一投票與排行榜

這份文件說明要上線社群功能時怎麼做。現在的遊戲沒有後端，也沒有加入任何金鑰。免費額度會變動，動工前請先查官方頁面。

## 玩法

1. 玩家評分後按「投稿今日伸展台」，每人每天每主題一套。
2. 投票頁一次顯示兩套，點一套就換下一組。
3. 每天結算前 50 名，隔天首頁顯示冠軍造型。

## 核心原則：只收造型碼，不收圖片

投稿內容只有 `#look-` 造型碼、主題和暱稱代號。畫面由每個人的瀏覽器用遊戲素材畫出來，所以：

- 不可能上傳不當圖片，也不需要圖片審核或圖片流量費。
- 伺服器用同一份 `decodeLook` 和 `scoreLook` 重算分數，不相信用戶端送來的數字。
- 遊戲的角色是兒童造型，玩家也可能未成年。**第一版不開放自由輸入暱稱**，改用系統組合的代號（形容詞＋單品，例如「閃亮的貝雷帽」），也不做留言和私訊。

## 後端選擇

| | Cloudflare Workers + D1 | Supabase |
|---|---|---|
| 適合 | 大量短請求、全球讀取 | 需要 SQL 後台、即時更新 |
| 計票 | D1 或 Durable Objects | Postgres 函式 |
| 要注意 | KV 不適合計票：同一個鍵每秒約只能寫一次，且會延遲同步 | 免費專案閒置會暫停；必須開 RLS |

**建議用 Workers + D1，KV 只放快取**（今日配對清單、排行榜）。原本構想的「Workers + KV」直接用 KV 計票會掉票。

## 資料表

```sql
create table entries (
  id text primary key, day text not null, theme text not null, look text not null,
  score integer not null, alias text not null, voter text not null,
  shown integer default 0, wins integer default 0, hidden integer default 0,
  unique (day, theme, voter), unique (day, theme, look)
);
create table votes (
  pair text not null, voter text not null, winner text not null, at integer not null,
  primary key (pair, voter)
);
```

## API

| 路徑 | 作用 |
|---|---|
| `POST /entries` | 驗證 Turnstile，解碼造型碼，重算分數後存入 |
| `GET /pair?theme=` | 給一組對戰和簽章票券（HMAC，2 分鐘內有效，只能用一次） |
| `POST /votes` | 驗證票券，寫入一票 |
| `GET /board?day=&theme=` | 排行榜，KV 快取 60 秒 |
| `POST /report` | 檢舉，三個不同投票者檢舉就先隱藏 |

## 防洗票

- **配對由伺服器決定**：玩家不能指定投給誰，拉票連結沒有作用。
- **一次性票券**：沒有領過配對就不能投票，重送無效。
- **Turnstile**：投稿和每 20 票驗證一次。
- **匿名投票者代號**：`HMAC(每日更換的密鑰, IP + User-Agent)`，隔天失效，不存原始 IP。學校和電信網路會共用 IP，所以每個代號的上限要放寬（例如每天 200 票），不能只允許一票。
- **排名用勝率下界**（Wilson score），曝光少於 30 次不進榜。這樣少量灌票很難上榜。
- **異常偵測**：同一代號連續投同一側，或平均 0.5 秒內就投票，該批票不計。

## 內容與隱私

- 造型碼必須能解碼，且重新編碼後相同，才接受。
- 不收集姓名、電子郵件、精確位置。上線前要補隱私權說明，並確認各地對兒童資料的規定（例如美國 COPPA、歐盟 GDPR）。
- 投稿資料保留 30 天，投票紀錄保留 7 天。

## 上線順序

1. 前端做「本機模擬投票」，用 20 套靈感造型確認玩法有趣。
2. 只開投稿和投票，不公開排行榜，觀察一週的洗票狀況。
3. 開排行榜和「昨日冠軍」。
4. 冠軍造型卡可分享，連回當天主題（`#theme-<id>`）。

## 要看的數字

| 指標 | 怎麼算 | 初期目標（假設值，上線後依實際數據調整） |
|---|---|---|
| 分享率 | `share_card_saved` + `native_share` ÷ `theme_score` | 8% |
| 挑戰開啟 | `friend_challenge_opened` ÷ 分享數 | 0.5 |
| 隔日回訪 | 需要分析工具的回訪報表 | 20% |

每位玩家平均帶來的新玩家數 = 分享率 × 每次分享帶來的開啟數 × 新玩家比例。要大於 1 才會自然成長，多數遊戲做不到，所以仍需要短影音和社群經營帶流量。
