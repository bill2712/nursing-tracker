# 關咗 app 都收到提醒

呢個細程式放喺你自己嘅 Cloudflare 免費帳戶，時間到就傳通知去你哋嘅手機。

**佢知道嘅資料：** 上次餵奶、換片、沖涼時間，係咪計緊時，疫苗日期，同埋每部手機嘅通知地址同提醒設定。冇寶寶嘅名，亦冇 Firebase 權限，讀唔到其他紀錄。

## 設定（做一次）

1. 撳呢個掣，登入或者免費開一個 Cloudflare 帳戶，跟住畫面撳到完成：

   [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/bill2712/nursing-tracker/tree/main/reminder-worker)

2. 複製完成後見到嘅網址，例如 `https://nurturetrack-reminders.xxx.workers.dev`。
3. 開 app →「設定」→「關咗 app 都提醒」，貼上網址，撳「連接」。
4. 每部手機都去同一個位，開「呢部裝置收通知」，再撳「測試通知」試下。iPhone 要先將 app 加到主畫面，再由主畫面開（iOS 16.4 或以上）。

第一個連接嘅家庭會鎖定呢個服務，其他人用唔到。想重新開始，喺 Cloudflare 刪除呢個 Worker 再部署一次。

## For developers

- `src/plan.js`: when each reminder is due. `src/webpush.js`: Web Push encryption (RFC 8291) and VAPID (RFC 8292). `src/family.js`: the stored phones and the alarm. `src/index.js`: the HTTP API and Durable Object.
- No secrets to configure: the VAPID keys are created on first use and stay in the Durable Object.
- Tests run with the app's own: `npm test` in the repository root.
