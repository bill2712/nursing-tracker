import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { isStandalone } from '../services/install';
import { auth, googleProvider } from '../services/firebase';

const Login: React.FC = () => {
  const [notFinished, setNotFinished] = useState(false);

  const handleLogin = async () => {
    setNotFinished(false);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code = (error as { code?: string }).code || '';
      if (code === 'auth/cancelled-popup-request') return; // a second tap opened a newer window
      // Usually a choice, but phones also report it when the login got lost.
      if (code === 'auth/popup-closed-by-user' || code === 'auth/user-cancelled') { setNotFinished(true); return; }
      console.error('Login failed', error);
      if (code === 'auth/popup-blocked') alert('瀏覽器擋咗登入視窗。請允許彈出視窗，再試一次。');
      else if (code === 'auth/network-request-failed') alert('連唔到網絡，請檢查後再試。');
      else alert(`登入唔到，請再試一次。${isStandalone() ? '如果一直唔得，可以用瀏覽器開返呢個網頁登入。' : ''}（${code || '不明原因'}）`);
    }
  };

  return (
    <div className="login-page min-h-screen flex flex-col items-center justify-center p-4">
      <div className="login-card animate-soft-pop max-w-md w-full rounded-[2rem] p-8 sm:p-10 text-center space-y-7">
        <div className="login-mark w-24 h-24 rounded-[2rem] flex items-center justify-center mx-auto -rotate-3">
           <span className="text-5xl rotate-3">👶</span>
        </div>
        <div>
           <p className="page-eyebrow mb-2">NurtureTrack</p>
           <h1 className="text-3xl font-black tracking-tight text-slate-800 dark:text-slate-100 mb-3">寶寶照顧，輕鬆記錄</h1>
           <p className="mx-auto max-w-xs leading-relaxed text-slate-500 dark:text-slate-400">即時與家人同步餵奶、換片、副食及成長紀錄。</p>
        </div>
        <button
          onClick={handleLogin}
          className="w-full min-h-14 py-3.5 px-4 bg-white/90 dark:bg-slate-800 border border-white dark:border-slate-700 hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-black rounded-2xl flex items-center justify-center gap-3 transition-all shadow-lg shadow-slate-200/70 dark:shadow-none group active:scale-[0.99]"
        >
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-6 h-6 group-hover:scale-110 transition-transform" />
          使用 Google 帳號登入
        </button>
        {notFinished && <p role="status" className="text-sm font-bold text-slate-600">登入未完成，撳多次就得。</p>}
      </div>
    </div>
  );
};

export default Login;
