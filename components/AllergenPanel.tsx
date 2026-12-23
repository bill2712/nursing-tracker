import React, { useMemo, useState } from 'react';
import { format, startOfDay, subDays } from 'date-fns';
import { AllergenEntry, AppState } from '../types';
import { ALLERGENS, KEEP_OFFERING_DAYS, findAllergensInLogs } from '../services/allergens';
import { requireLoaded, saveAllergens } from '../services/sharedState';
import { OlderLogsState } from '../services/olderLogs';
import { CheckIcon } from './Icons';
import DraftField from './DraftField';
import { showToast } from './Toast';

interface Props {
  appState: AppState;
  older: OlderLogsState;
  onLoadOlder: (untilTs?: number) => Promise<void>;
}

const SEARCH_DAYS = 90;

const AllergenPanel: React.FC<Props> = ({ appState, older, onLoadOlder }) => {
  const { allergens, logs, sharedLoaded } = appState;
  const [askReaction, setAskReaction] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const found = useMemo(() => findAllergensInLogs(logs, Date.now()), [logs]);
  const suggestions = ALLERGENS.filter(({ id }) => found[id] && !allergens[id]);
  const tried = ALLERGENS.filter(({ id }) => allergens[id]).length;

  const save = (entries: Record<string, AllergenEntry | null>) => { if (requireLoaded(sharedLoaded)) saveAllergens(entries); };
  const fromLogs = (id: string): AllergenEntry => ({
    firstOn: found[id]?.firstAt ?? Date.now(), ...(found[id]?.reaction ? { reaction: found[id].reaction } : {})
  });

  const toggle = (id: string) => {
    const previous = allergens[id];
    save({ [id]: previous ? null : fromLogs(id) });
    setAskReaction(null);
    if (previous) showToast({ message: '已取消', actionLabel: '復原', onAction: () => saveAllergens({ [id]: previous }) });
  };

  const changeDate = (id: string, value: string) => {
    const date = new Date(`${value}T00:00:00`);
    if (!value || Number.isNaN(date.getTime()) || date.getFullYear() < 2000 || date.getTime() > Date.now()) return;
    save({ [id]: { ...allergens[id], firstOn: date.getTime() } });
  };

  const searchStart = startOfDay(subDays(Date.now(), SEARCH_DAYS)).getTime();
  const canSearch = older.hasMore && older.loadedFrom > searchStart;
  const search = () => onLoadOlder(searchStart)
    .then(() => showToast({ message: `已經睇過近 ${SEARCH_DAYS} 日嘅紀錄` }))
    .catch(error => { console.error(error); showToast({ message: '載入唔到，請檢查網絡後再試', tone: 'error' }); });

  return (
    <>
      <section className="ui-card rounded-3xl p-4">
        <p className="text-xs font-bold text-slate-500 dark:text-slate-400">常見致敏食物</p>
        <h2 className="mt-0.5 text-lg font-black text-slate-800 dark:text-slate-100">試過 {tried} / {ALLERGENS.length} 種</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          約 6 個月開始固體食物就可以逐樣試。試過冇事就每星期食幾次，有助減低敏感機會。
        </p>
        <button onClick={() => setShowGuide(value => !value)} aria-expanded={showGuide} className="mt-2 min-h-11 text-sm font-bold text-indigo-600 dark:text-indigo-400">
          {showGuide ? '收起' : '點樣試、有咩反應要留意'}
        </button>
        {showGuide && (
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            <li>一次只試一種新嘅，寶寶精神好嗰日、日頭試。</li>
            <li>第一次先食 ¼ BB 匙羹，等 10–15 分鐘冇事先再食。</li>
            <li>如果有嚴重濕疹，或者已知對某樣食物敏感，試之前先問醫生。</li>
            <li>輕微反應：出紅疹、風疹、流鼻水、眼癢、嘔、咳。停食，再問醫生。</li>
            <li className="font-bold text-rose-700 dark:text-rose-400">
              嚴重反應：口、舌或喉嚨腫，呼吸困難、喘鳴，不停咳，面或嘴唇變白變藍，軟弱冇力。即刻打 9-1-1。
            </li>
          </ul>
        )}
      </section>

      {suggestions.length > 0 && (
        <section className="ui-card rounded-3xl p-4">
          <h2 className="text-sm font-black text-slate-800 dark:text-slate-100">副食紀錄入面搵到</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {suggestions.map(({ id, name }) => `${name}（${format(found[id].firstAt, 'M月d日')}）`).join('、')}
          </p>
          <button
            onClick={() => save(Object.fromEntries(suggestions.map(({ id }) => [id, fromLogs(id)])))}
            className="primary-action mt-3 w-full py-3 text-sm"
          >
            全部剔做試過
          </button>
        </section>
      )}

      <section className="ui-card overflow-hidden rounded-3xl">
        {ALLERGENS.map(({ id, name, icon, idea }) => {
          const entry = allergens[id];
          const last = found[id]?.lastAt;
          const editingReaction = !!entry && (!!entry.reaction || askReaction === id);
          return (
            <div key={id} className="flex items-start gap-2 border-t border-slate-100 py-2 pl-2 pr-4 first:border-t-0 dark:border-slate-800">
              <button role="checkbox" aria-checked={!!entry} aria-label={`試過${name}`} onClick={() => toggle(id)} className="grid h-11 w-11 shrink-0 place-items-center">
                <span className={`grid h-6 w-6 place-items-center rounded-full border-2 text-white ${!entry ? 'border-slate-400 dark:border-slate-500' : entry.reaction ? 'border-rose-600 bg-rose-600' : 'border-emerald-600 bg-emerald-600'}`}>
                  {entry && (entry.reaction ? <span aria-hidden="true" className="text-sm font-black">!</span> : <CheckIcon className="h-3.5 w-3.5" />)}
                </span>
              </button>
              <div className="min-w-0 flex-1 py-2.5">
                <p className="text-sm font-bold text-slate-800 dark:text-slate-200"><span aria-hidden="true">{icon}</span> {name}</p>
                {!entry && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{idea}</p>}
                {entry && (
                  <div className="mt-1 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                    <label className="flex items-center gap-2">
                      第一次
                      <input
                        type="date" value={format(entry.firstOn, 'yyyy-MM-dd')} max={format(Date.now(), 'yyyy-MM-dd')}
                        onChange={event => changeDate(id, event.target.value)}
                        className="rounded border border-slate-200 bg-transparent px-2 py-1 dark:border-slate-700"
                      />
                    </label>
                    <p>{last ? `最近紀錄：${format(last, 'M月d日')}` : '已載入嘅紀錄入面未見到'}</p>
                    {editingReaction ? (
                      <>
                        <DraftField
                          ariaLabel={`${name}嘅反應`} value={entry.reaction || ''} placeholder="例如：口邊紅疹，半個鐘後退"
                          className="w-full rounded-lg border border-slate-200 p-2 text-sm dark:border-slate-700"
                          onDraft={() => {}}
                          onCommit={text => { setAskReaction(id); save({ [id]: { firstOn: entry.firstOn, reaction: text.trim() } }); }}
                        />
                        <p className="font-bold text-rose-700 dark:text-rose-400">有反應就先停食，問過醫生先再試。</p>
                      </>
                    ) : (
                      <button onClick={() => setAskReaction(id)} className="min-h-8 font-bold text-indigo-600 dark:text-indigo-400">有反應？撳此記低</button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {canSearch && (
        <button onClick={search} disabled={older.loading} className="ui-card min-h-12 w-full rounded-2xl text-sm font-bold text-slate-700 disabled:opacity-60 dark:text-slate-200">
          {older.loading ? '載入緊…' : `由近 ${SEARCH_DAYS} 日嘅副食紀錄搵`}
        </button>
      )}
      <p className="px-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        記副食時寫低食物名，呢度會自動對返。超過 {KEEP_OFFERING_DAYS} 日冇再食，首頁會提你。資料參考 HealthLink BC，唔代替醫生意見。
      </p>
    </>
  );
};

export default AllergenPanel;
