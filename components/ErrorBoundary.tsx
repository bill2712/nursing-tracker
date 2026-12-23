import React from 'react';

interface Props {
  children: React.ReactNode;
  resetKey?: unknown; // changing it (e.g. switching tab) tries to render again
}

interface State { error: Error | null }

// Without this, one failing page blanked the whole app, nav bar included.
// The usual cause is a tab left open across a new release: the files it still
// needs are gone from the server, and only a reload helps.
class ErrorBoundary extends React.Component<Props, State> {
  declare props: Props;
  declare setState: React.Component<Props, State>['setState'];
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error(error);
  }

  componentDidUpdate(previous: Props) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    const outdated = /dynamically imported module|Importing a module script failed|Failed to fetch|ChunkLoad/i.test(this.state.error.message);
    return (
      <div role="alert" className="flex min-h-full flex-col items-center justify-center gap-3 p-8 text-center">
        <p className="text-lg font-black text-slate-700 dark:text-slate-200">{outdated ? '呢頁載入唔到' : '呢頁出咗問題'}</p>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {outdated ? '可能係 app 啱啱更新咗，或者網絡唔穩。重新載入就可以。' : '已儲存嘅紀錄唔受影響。請重新載入再試。'}
        </p>
        <button onClick={() => window.location.reload()} className="primary-action px-6 py-3 text-sm">重新載入</button>
      </div>
    );
  }
}

export default ErrorBoundary;
