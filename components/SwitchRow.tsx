import React from 'react';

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

export default SwitchRow;
