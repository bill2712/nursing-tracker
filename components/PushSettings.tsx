import React, { useEffect, useState } from 'react';
import { AppState } from '../types';
import { requireLoaded, savePushServer } from '../services/sharedState';
import { PushError, connectServer, disablePush, enablePush, getPushSupport, isPushOn, testPush } from '../services/push';
import { canPromptInstall, isIos, isStandalone, promptInstall, subscribeInstall } from '../services/install';
import { showToast } from './Toast';
import SwitchRow from './SwitchRow';

const DEPLOY_URL = 'https://deploy.workers.cloudflare.com/?url=https://github.com/bill2712/nursing-tracker/tree/main/reminder-worker';

export const InstallCard: React.FC = () => {
  const [canPrompt, setCanPrompt] = useState(canPromptInstall);
  useEffect(() => subscribeInstall(() => setCanPrompt(canPromptInstall())), []);

  return (
    <section className="space-y-4">
      <h3 className="text-sm font-bold text-slate-500 dark:text-slate-400">加到主畫面</h3>
      <div className="ui-card p-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {isStandalone() ? <p>✅ 你而家係由主畫面開，唔使再加。</p>
          : isIos() ? (
            <>
              <p>好似普通 app 咁有圖示、全螢幕開，亦係 iPhone 收通知嘅條件。</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5">
                <li>撳「分享」掣（方格加向上箭咀）。Safari 喺畫面下面，或者喺「⋯」入面；Chrome 喺網址列右邊。</li>
                <li>向下碌，揀「加入主畫面」，再撳「加入」。</li>
                <li>由主畫面開，登入多一次 Google。紀錄會自動同步返。</li>
              </ol>
            </>
          ) : canPrompt ? (
            <>
              <p>好似普通 app 咁有圖示、全螢幕開。</p>
              <button onClick={() => { void promptInstall(); }} className="primary-action mt-3 w-full py-3 text-sm">加到主畫面</button>
            </>
          ) : <p>喺瀏覽器選單（⋮）揀「安裝應用程式」或者「加到主畫面」，就會好似普通 app 咁開。</p>}
      </div>
    </section>
  );
};

export const PushCard: React.FC<{ appState: AppState }> = ({ appState }) => {
  const [address, setAddress] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { push } = appState;
  const [on, setOn] = useState(() => isPushOn(push));
  const support = getPushSupport();

  const attempt = async (work: () => Promise<void>) => {
    if (busy || !requireLoaded(appState.sharedLoaded && appState.logsLoaded)) return;
    setBusy(true);
    setError('');
    try { await work(); }
    catch (problem) {
      console.error(problem);
      setError(problem instanceof PushError ? problem.message : '做唔到，請檢查網絡後再試。');
    } finally { setBusy(false); }
  };

  const connect = () => attempt(async () => {
    savePushServer(await connectServer(address, push?.key));
    setAddress('');
    showToast({ message: '已連接。跟住喺每部手機開啟' });
  });
  const toggle = () => attempt(async () => {
    if (on) { setOn(false); await disablePush(push); return; }
    await enablePush(push!, appState);
    setOn(true);
    showToast({ message: '已開啟，撳「測試」試下' });
  });
  const disconnect = () => attempt(async () => {
    if (!confirm('兩部手機都會收唔到通知。確定中斷連接？')) return;
    setOn(false);
    await disablePush(push);
    savePushServer({ url: '', key: push!.key });
  });

  return (
    <section className="space-y-4">
      <h3 className="text-sm font-bold text-slate-500 dark:text-slate-400">關咗 app 都提醒</h3>
      <div className="ui-card px-5 py-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {!push?.url ? (
          <>
            <p>要一個細嘅免費服務幫手傳通知，放喺你自己嘅 Cloudflare 帳戶。全家做一次就得：</p>
            <ol className="mt-2 list-decimal space-y-2 pl-5">
              <li>
                <a href={DEPLOY_URL} target="_blank" rel="noopener noreferrer" className="font-bold text-indigo-600 underline dark:text-indigo-400">開 Cloudflare 設定頁</a>
                ，登入或者免費開戶，跟住畫面撳到完成。
              </li>
              <li>複製佢俾你嘅網址（尾係 workers.dev），貼喺下面。</li>
            </ol>
            <input
              type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false}
              value={address} onChange={event => setAddress(event.target.value)}
              aria-label="提醒服務網址" placeholder="https://….workers.dev"
              className="mt-3 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-base dark:border-slate-700"
            />
            <button onClick={connect} disabled={busy || !address.trim()} className="primary-action my-2 w-full py-3 text-sm disabled:opacity-50">{busy ? '連接緊…' : '連接'}</button>
          </>
        ) : (
          <>
            {support === 'ok' ? (
              <>
                <SwitchRow label="呢部裝置收通知" note={busy ? '等等…' : '用上面嘅提醒時間'} checked={on} onChange={toggle} />
                {on && (
                  <button onClick={() => attempt(async () => { await testPush(push); showToast({ message: '已傳送，幾秒內會見到' }); })} disabled={busy} className="mb-2 min-h-11 w-full rounded-xl bg-slate-100 font-bold text-slate-700 disabled:opacity-60 dark:bg-slate-800 dark:text-slate-200">
                    測試通知
                  </button>
                )}
              </>
            ) : support === 'install-first' ? (
              <p className="py-1">服務已連接。iPhone 要先將 app 加到主畫面，再由主畫面開，先可以喺呢度開啟（iOS 16.4 或以上）。</p>
            ) : <p className="py-1">服務已連接，但呢個瀏覽器收唔到通知。可以喺另一部手機開啟。</p>}
            <button onClick={disconnect} disabled={busy} className="min-h-11 text-xs font-bold text-slate-500 underline dark:text-slate-400">中斷連接或者轉網址</button>
          </>
        )}
        {error && <p role="alert" className="pb-2 font-bold text-rose-700 dark:text-rose-400">{error}</p>}
      </div>
    </section>
  );
};
