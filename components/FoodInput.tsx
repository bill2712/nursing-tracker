import React from 'react';
import { mergeFoods } from '../utils';

interface Props {
  foods: string[] | undefined;
  text: string; // typed but not added yet; the form saves this too
  onFoods: (foods: string[]) => void;
  onText: (text: string) => void;
  suggestions?: string[];
}

const FoodInput: React.FC<Props> = ({ foods, text, onFoods, onText, suggestions = [] }) => {
  const add = (value: string) => {
    onFoods(mergeFoods(foods, value));
    onText('');
  };
  const unused = suggestions.filter(name => !foods?.includes(name));

  return (
    <div className="space-y-2">
      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">食物</span>
      {!!foods?.length && (
        <div className="flex flex-wrap gap-2">
          {foods.map(food => (
            <button
              key={food}
              type="button"
              aria-label={`移除${food}`}
              onClick={() => onFoods(foods.filter(name => name !== food))}
              className="min-h-8 rounded-lg bg-orange-100 px-2.5 text-xs font-bold text-orange-800 dark:bg-orange-900/30 dark:text-orange-300"
            >
              {food} ×
            </button>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <input
          type="text"
          value={text}
          aria-label="食物名稱"
          placeholder="例如：南瓜、三文魚"
          enterKeyHint="done"
          className="min-w-0 flex-1 rounded-lg border border-slate-200 p-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          onChange={event => onText(event.target.value)}
          onKeyDown={event => {
            // Enter also confirms a word in Chinese input; that is not "add".
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) add(event.currentTarget.value);
          }}
        />
        <button type="button" onClick={() => add(text)} className="rounded-lg bg-orange-600 px-3 py-2 text-sm font-bold text-white">加入</button>
      </div>
      {unused.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="最近食過">
          {unused.slice(0, 8).map(name => (
            <button key={name} type="button" onClick={() => onFoods(mergeFoods(foods, name))} className="min-h-8 rounded-full border border-orange-200 px-2.5 text-xs font-bold text-slate-600 dark:border-orange-900 dark:text-slate-300">
              ＋{name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default FoodInput;
