import React, { useState } from 'react';
import { AppState, BabyProfile, LogEntry, ReminderConfig } from '../types';
import { exportToCSV, downloadFile } from '../utils';
import { format } from 'date-fns';
import { applyRestore, buildBackup, parseBackup, planRestore } from '../services/backup';
import { requireLoaded, saveProfile } from '../services/sharedState';
import { askNotificationPermission, canUseNotifications } from '../services/notifications';
import { showToast } from './Toast';

interface SettingsProps {
  appState: AppState;
  setAppState: React.Dispatch<React.SetStateAction<AppState>>;
  getAllLogs?: () => Promise<LogEntry[]>;
}

const Settings: React.FC<SettingsProps> = ({ appState, setAppState, getAllLogs }) => {
  const [importText, setImportText] = useState('');
  const [showImport, setShowImport] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  // Backups must include every log, not only the recent days kept live.
  const withAllLogs = async (label: string, use: (logs: LogEntry[]) => void | Promise<void>) => {
    if (busy || !requireLoaded(appState.logsLoaded && appState.sharedLoaded)) return;
    setBusy(label);
    try {
      const logs = getAllLogs ? await getAllLogs() : appState.logs;
      await use(logs);
    } catch (error) {
      console.error(error);
      alert('做唔到，請檢查網絡後再試。');
    } finally {
      setBusy(null);
    }
  };

  const handleCopy = () => withAllLogs('準備緊備份…', async logs => {
    const text = JSON.stringify(buildBackup(logs, appState));
    try {
      await navigator.clipboard.writeText(text);
      showToast({ message: '已複製備份文字' });
    } catch {
      // iPhone only allows copying right after the tap, not after loading.
      alert('呢部機唔畀複製咁多文字，請用「下載備份檔」。');
    }
  });

  const handleDownloadBackup = () => withAllLogs('準備緊備份…', logs => {
    downloadFile(JSON.stringify(buildBackup(logs, appState), null, 2), `nurturetrack-backup-${format(new Date(), 'yyyy-MM-dd-HHmm')}.json`, 'application/json');
  });

  const importBackup = (text: string, onDone?: () => void) => {
    let backup: ReturnType<typeof parseBackup>;
    try {
      backup = parseBackup(text);
    } catch (error) {
      console.error(error);
      alert('讀唔到呢份備份。請確認係由呢個 app 匯出嘅檔案或者文字。');
      return;
    }
    withAllLogs('匯入緊，請唔好關閉…', async logs => {
      const plan = planRestore(backup, logs, appState);
      const skipped = backup.skipped ? `\n有 ${backup.skipped} 項讀唔到，會略過。` : '';
      if (!plan.logs.length && !plan.otherCount) {
        alert(`冇新資料需要匯入，全部已經有。${skipped}`);
        return;
      }
      if (!navigator.onLine) {
        alert('匯入需要上網，請連線後再試。');
        return;
      }
      if (!confirm(`會加入 ${plan.logs.length} 項日常紀錄${plan.otherCount ? `，同 ${plan.otherCount} 項成長／疫苗／發展紀錄` : ''}。現有資料唔會改。繼續？${skipped}`)) return;
      await applyRestore(plan);
      onDone?.();
      alert(`已經匯入並同步 ${plan.logs.length + plan.otherCount} 項。`);
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    const text = await file.text().catch(() => '');
    input.value = '';
    importBackup(text);
  };

  const updateReminders = (changes: Partial<ReminderConfig>) =>
    setAppState(prev => ({ ...prev, reminders: { ...prev.reminders, ...changes } }));

  const toggleNotifications = async () => {
    if (appState.reminders.enabled) { updateReminders({ enabled: false }); return; }
    if (await askNotificationPermission()) updateReminders({ enabled: true });
    else alert('瀏覽器未允許通知。請喺瀏覽器設定開返，再試一次。');
  };

  // Only the edited fields, so an update from the other phone doesn't wipe what
  // is being typed here.
  const [profileEdits, setProfileEdits] = useState<Partial<BabyProfile>>({});
  const localProfile = { ...appState.babyProfile, ...profileEdits };
  const setLocalProfile = (update: (previous: BabyProfile) => BabyProfile) => {
    const next = update(localProfile);
    setProfileEdits({ name: next.name, birthDate: next.birthDate, gender: next.gender });
  };
  const hasProfileEdits = Object.keys(profileEdits).length > 0;

  const handleSaveProfile = () => {
    if (!requireLoaded(appState.sharedLoaded)) return;
    const name = localProfile.name.trim();
    if (!name) { alert('請輸入名字'); return; }
    if (localProfile.birthDate > Date.now()) { alert('出生日期不能遲於今日'); return; }
    saveProfile({ name, birthDate: localProfile.birthDate, gender: localProfile.gender });
    setProfileEdits({});
    showToast({ message: '已儲存寶寶資料' });
  };

  return (
    <div className="page-shell space-y-8 p-4 pb-24 sm:p-5 sm:pb-24">
      <header className="page-header">
        <div>
          <p className="page-eyebrow">個人化</p>
          <h1 className="page-title">設定</h1>
        </div>
        <div className="flex items-center space-x-3">
             <span className="text-sm font-bold text-slate-500 dark:text-slate-400">深色模式</span>
             <button 
               role="switch"
               aria-checked={appState.darkMode}
               aria-label="深色模式"
               onClick={() => setAppState(prev => ({ ...prev, darkMode: !prev.darkMode }))}
               className={`w-12 h-6 rounded-full p-1 transition-colors duration-200 ease-in-out ${appState.darkMode ? 'bg-indigo-600' : 'bg-slate-200'}`}
             >
               <div className={`w-4 h-4 bg-white rounded-full shadow-md transform transition-transform duration-200 ${appState.darkMode ? 'translate-x-6' : 'translate-x-0'}`}></div>
             </button>
        </div>
      </header>

      {/* Baby Profile */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">寶寶設定</h3>
            <button 
                onClick={handleSaveProfile}
                disabled={!hasProfileEdits}
                className="primary-action px-4 py-2.5 text-xs disabled:opacity-50"
            >
                儲存設定
            </button>
        </div>
        
        <div className="ui-card space-y-4 p-6">
           
           <div className="space-y-2">
             <label className="text-sm font-medium text-slate-700 dark:text-slate-300">名字</label>
             <input 
                type="text"
                value={localProfile.name}
                onChange={(e) => setLocalProfile(prev => ({ ...prev, name: e.target.value }))}
                className="w-full p-2 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
             />
           </div>

           <div className="space-y-2">
             <label className="text-sm font-medium text-slate-700 dark:text-slate-300">出生日期</label>
             <input 
                type="date"
                value={format(new Date(localProfile.birthDate), 'yyyy-MM-dd')}
                onChange={(e) => {
                    if (!e.target.value) return;
                    const localTs = new Date(`${e.target.value}T00:00:00`).getTime();
                    setLocalProfile(prev => ({ ...prev, birthDate: localTs }));
                }}
                className="w-full p-2 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500"
             />
           </div>

           <div className="space-y-2">
             <label className="text-sm font-medium text-slate-700 dark:text-slate-300">性別 (WHO 生長曲線標準)</label>
             <div className="flex gap-2">
                 <button 
                    onClick={() => setLocalProfile(prev => ({ ...prev, gender: 'boy' }))}
                    className={`flex-1 py-2 rounded-lg font-bold text-sm transition-colors ${localProfile.gender === 'boy' ? 'bg-blue-500 text-white shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700'}`}
                 >
                    男寶寶
                 </button>
                 <button 
                    onClick={() => setLocalProfile(prev => ({ ...prev, gender: 'girl' }))}
                    className={`flex-1 py-2 rounded-lg font-bold text-sm transition-colors ${localProfile.gender === 'girl' ? 'bg-pink-500 text-white shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700'}`}
                 >
                    女寶寶
                 </button>
             </div>
           </div>

        </div>
      </section>

      {/* Reminders */}
      <section className="space-y-4">
        <h3 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">提醒</h3>
        <div className="ui-card divide-y divide-slate-100 px-5 dark:divide-slate-800">
          <ReminderSelect
            label="餵奶" value={appState.reminders.feeding}
            options={[120, 150, 180, 210, 240, 270, 300, 360].map(minutes => ({ value: minutes, label: `${minutes / 60} 小時後` }))}
            onChange={feeding => updateReminders({ feeding })}
          />
          <ReminderSelect
            label="換片" value={appState.reminders.diaper}
            options={[120, 180, 240, 300, 360].map(minutes => ({ value: minutes, label: `${minutes / 60} 小時後` }))}
            onChange={diaper => updateReminders({ diaper })}
          />
          <ReminderSelect
            label="沖涼" value={appState.reminders.bathDays}
            options={[1, 2, 3, 4, 7].map(days => ({ value: days, label: `${days} 日後` }))}
            onChange={bathDays => updateReminders({ bathDays })}
          />
          <SwitchRow
            label="夜晚唔提醒" note="晚上 10 時至朝早 7 時"
            checked={appState.reminders.quietNight}
            onChange={() => updateReminders({ quietNight: !appState.reminders.quietNight })}
          />
          {canUseNotifications() && (
            <SwitchRow
              label="電腦彈出通知" note="要開住呢個分頁先會彈出"
              checked={appState.reminders.enabled} onChange={toggleNotifications}
            />
          )}
        </div>
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          提醒會喺「追蹤」頁最頂顯示，只影響呢部裝置。關咗 app 就唔會響；疫苗可以喺「健康」→「疫苗」加入手機日曆，日曆會提你。
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">資料管理</h3>
        
        <div className="ui-card overflow-hidden">
           <button 
              onClick={() => withAllLogs('準備緊 CSV…', logs => exportToCSV(logs))}
              className="w-full text-left px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
           >
              下載 CSV（Excel 可以開）
           </button>
        </div>
      </section>

      <section className="space-y-4">
        <h3 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">備份</h3>
        <p className="text-sm text-slate-500 dark:text-slate-400">
           資料平時已經自動同步到雲端，同伴侶登入就睇到。備份檔包括全部日常、成長、疫苗同發展紀錄，建議間中下載一份。
        </p>

        <div className="ui-card space-y-4 p-6">
            {/* Download Backup */}
            <button 
                onClick={handleDownloadBackup}
                className="w-full py-3 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 font-semibold rounded-lg border border-indigo-100 dark:border-indigo-900 hover:bg-indigo-100 dark:hover:bg-indigo-900/30 flex items-center justify-center space-x-2"
            >
                <span>下載備份檔</span>
            </button>
            
            {/* Upload Backup */}
            <div className="relative">
                <input 
                    type="file" 
                    accept=".json,application/json"
                    aria-label="由備份檔還原"
                    onChange={handleFileUpload}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <button 
                    className="w-full py-3 bg-slate-800 dark:bg-slate-700 text-white font-semibold rounded-lg hover:bg-slate-900 dark:hover:bg-slate-600 pointer-events-none"
                >
                    由備份檔還原
                </button>
            </div>

            <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
                <p className="text-xs text-slate-400 mb-2 text-center">或者用文字</p>
                <div className="flex space-x-2">
                    <button 
                        onClick={handleCopy}
                        className="flex-1 py-2 text-xs font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 rounded-lg"
                    >
                        複製文字
                    </button>
                    <button 
                        onClick={() => setShowImport(!showImport)}
                        className="flex-1 py-2 text-xs font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 rounded-lg"
                    >
                        {showImport ? '隱藏文字匯入' : '貼上文字'}
                    </button>
                </div>
                
                {showImport && (
                    <div className="mt-3 space-y-3 animate-fade-in">
                        <textarea 
                            className="w-full h-32 p-3 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 dark:text-slate-300"
                            placeholder="喺度貼上備份文字…"
                            value={importText}
                            onChange={(e) => setImportText(e.target.value)}
                        />
                        <button 
                            onClick={() => importBackup(importText, () => { setImportText(''); setShowImport(false); })}
                            disabled={!importText}
                            className="w-full py-3 bg-slate-800 dark:bg-slate-700 text-white font-semibold rounded-lg hover:bg-slate-900 dark:hover:bg-slate-600 disabled:opacity-50"
                        >
                            匯入文字資料
                        </button>
                    </div>
                )}
            </div>
        </div>
      </section>
      {busy && (
        <div role="status" className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40">
          <p className="flex items-center gap-3 rounded-2xl bg-white px-6 py-4 text-sm font-bold text-slate-700 shadow-xl dark:bg-slate-800 dark:text-slate-200">
            <span className="spinner spinner--small" aria-hidden="true" />{busy}
          </p>
        </div>
      )}
    </div>
  );
};

interface ReminderSelectProps {
  label: string;
  value: number;
  options: { value: number; label: string }[];
  onChange: (value: number) => void;
}

const ReminderSelect: React.FC<ReminderSelectProps> = ({ label, value, options, onChange }) => {
  // Keep a value saved by an older version selectable.
  const known = value === 0 || options.some(option => option.value === value);
  return (
    <label className="flex min-h-14 items-center justify-between gap-3 text-sm font-bold text-slate-700 dark:text-slate-200">
      {label}
      <select
        value={value}
        onChange={event => onChange(Number(event.target.value))}
        className="min-h-11 rounded-lg border border-slate-200 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
      >
        <option value={0}>唔提醒</option>
        {!known && <option value={value}>{Math.round(value / 6) / 10} 小時後</option>}
        {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
};

const SwitchRow: React.FC<{ label: string; note: string; checked: boolean; onChange: () => void }> = ({ label, note, checked, onChange }) => (
  <div className="flex min-h-14 items-center justify-between gap-3 py-2">
    <div>
      <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{label}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400">{note}</p>
    </div>
    <button role="switch" aria-checked={checked} aria-label={label} onClick={onChange} className="grid h-11 w-14 shrink-0 place-items-center">
      <span className={`h-7 w-12 rounded-full p-1 transition-colors ${checked ? 'bg-pink-600' : 'bg-slate-300 dark:bg-slate-600'}`}>
        <span className={`block h-5 w-5 rounded-full bg-white transition-transform ${checked ? 'translate-x-5' : ''}`} />
      </span>
    </button>
  </div>
);

export default Settings;
