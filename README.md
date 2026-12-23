# NurtureTrack 寶寶照顧紀錄

同屋企人即時同步嘅餵奶、換片、沖涼、副食、成長同疫苗紀錄。用緊嘅版本：<https://bill2712.github.io/nursing-tracker/>

- 關咗 app 都收到提醒：睇 [reminder-worker/README.md](reminder-worker/README.md)
- 加到手機主畫面：app 入面「設定」→「加到主畫面」

## Developing

React, TypeScript, Vite and Firebase (Google sign-in and Firestore).

```
npm install
npm run dev      # http://localhost:3000/nursing-tracker/, uses the real Firestore data
npm test
npm run build
```

Pushing to `main` runs the tests and publishes to GitHub Pages (`.github/workflows/deploy.yml`).

- `services/`: data, reminders and calculations, with their tests
- `components/`: the pages
- `data/`: vaccine schedule, milestones and checklists for British Columbia
- `reminder-worker/`: optional Cloudflare Worker that sends notifications while the app is closed
