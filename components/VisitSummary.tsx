import React, { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { format } from 'date-fns';
import { AppState } from '../types';
import { VISIT_DAYS, VisitSection, buildVisitSummary, visitSummaryText } from '../services/visit';
import { requireLoaded, saveVisitQuestions } from '../services/sharedState';
import { OlderLogsState } from '../services/olderLogs';
import { useLogRange } from '../services/useLogRange';
import DraftField from './DraftField';
import { showToast } from './Toast';

interface Props {
  appState: AppState;
  older: OlderLogsState;
  onLoadOlder: (untilTs?: number) => Promise<void>;
}

const Sections: React.FC<{ sections: VisitSection[] }> = ({ sections }) => (
  <>
    {sections.map(section => (
      <section key={section.title}>
        <h3>{section.title}</h3>
        <ul>{section.lines.map((line, index) => <li key={index}>{line}</li>)}</ul>
      </section>
    ))}
  </>
);

const VisitSummary: React.FC<Props> = ({ appState, older, onLoadOlder }) => {
  const range = useLogRange(VISIT_DAYS, older, onLoadOlder);
  const ready = appState.logsLoaded && appState.sharedLoaded;
  const now = Date.now();
  const sections = useMemo(() => (ready ? buildVisitSummary(appState, Date.now()) : []), [ready, appState]);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast({ message: '已複製，可以貼去 WhatsApp 或者電郵' });
    } catch {
      showToast({ message: '複製唔到，請用「列印」', tone: 'error' });
    }
  };

  const share = async () => {
    const text = visitSummaryText(sections, Date.now());
    if (!navigator.share) return copy(text);
    try { await navigator.share({ title: '覆診摘要', text }); }
    catch (error) { if ((error as Error).name !== 'AbortError') await copy(text); }
  };

  return (
    <>
      <section className="ui-card rounded-3xl p-4">
        <h2 className="text-base font-black text-slate-800 dark:text-slate-100">想問醫生嘅嘢</h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">平時諗到就寫低，每行一條。兩部手機都睇到。</p>
        <DraftField
          multiline ariaLabel="想問醫生嘅嘢" value={appState.visitQuestions}
          placeholder={'例如：\n夜晚仲使唔使餵奶？'}
          className="mt-2 min-h-24 w-full rounded-xl border border-slate-200 p-3 text-base dark:border-slate-700"
          onDraft={() => {}}
          onCommit={text => { if (requireLoaded(appState.sharedLoaded)) saveVisitQuestions(text); }}
        />
      </section>

      {range.missing && (range.failed ? (
        <button onClick={range.load} className="w-full rounded-2xl bg-amber-100 px-4 py-3 text-sm font-bold text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
          舊紀錄載入唔到，飲食平均只計近 10 日。撳此再試
        </button>
      ) : (
        <p role="status" className="flex items-center justify-center gap-2 py-1 text-xs font-bold text-slate-500 dark:text-slate-400">
          <span className="spinner spinner--small" aria-hidden="true" />載入緊較早嘅紀錄…
        </p>
      ))}

      <section aria-label="覆診摘要" className="ui-card visit-summary rounded-3xl p-4 text-slate-700 dark:text-slate-200">
        <h2 className="text-lg font-black text-slate-800 dark:text-slate-100">覆診摘要</h2>
        <Sections sections={sections} />
        <div className="mt-4 flex gap-2">
          <button onClick={share} className="primary-action flex-1 py-3 text-sm">傳送</button>
          <button onClick={() => window.print()} className="min-h-11 flex-1 rounded-xl bg-slate-100 text-sm font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">列印</button>
        </div>
      </section>
      <p className="px-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        摘要只係整理你哋嘅紀錄，唔係診斷。傳送之前睇一睇，裡面有寶寶嘅名同出生日期。
      </p>

      {createPortal(
        <div className="print-page visit-summary">
          <h1>覆診摘要</h1>
          <p>{format(now, 'yyyy年M月d日')}</p>
          <Sections sections={sections} />
        </div>, document.body
      )}
    </>
  );
};

export default VisitSummary;
