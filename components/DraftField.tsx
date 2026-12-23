import React, { useEffect, useRef, useState } from 'react';

interface Props {
  value: string; // the synced value
  onDraft: (value: string) => void; // every change
  onCommit: (value: string) => void; // after a short pause, or on leaving the field
  multiline?: boolean;
  className?: string;
  inputProps?: React.InputHTMLAttributes<HTMLInputElement>;
  placeholder?: string;
  ariaLabel: string;
}

const COMMIT_DELAY_MS = 600;

// A field for text that is stored in Firestore while you type. Binding an input
// straight to the synced value broke typing: the text only came back a moment
// later, so letters went missing and Chinese input was cut off half way.
// Here the field owns its text and the synced value is only read when idle.
const DraftField: React.FC<Props> = ({ value, onDraft, onCommit, multiline, className, inputProps, placeholder, ariaLabel }) => {
  const [text, setText] = useState(value);
  const focused = useRef(false);
  const timeoutId = useRef<number | undefined>(undefined);
  const pending = useRef<string | null>(null);
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;

  useEffect(() => {
    if (!focused.current && pending.current === null) setText(value);
  }, [value]);

  const flush = () => {
    window.clearTimeout(timeoutId.current);
    if (pending.current === null) return;
    const next = pending.current;
    pending.current = null;
    commitRef.current(next);
  };

  // Switching to another page mid-typing must not lose the text.
  useEffect(() => flush, []);

  const shared = {
    value: text,
    className,
    placeholder,
    'aria-label': ariaLabel,
    onFocus: () => { focused.current = true; },
    onBlur: () => { focused.current = false; flush(); },
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const next = event.target.value;
      setText(next);
      onDraft(next);
      pending.current = next;
      window.clearTimeout(timeoutId.current);
      timeoutId.current = window.setTimeout(flush, COMMIT_DELAY_MS);
    }
  };

  return multiline
    ? <textarea rows={2} {...shared} />
    : <input {...inputProps} {...shared} />;
};

export default DraftField;
