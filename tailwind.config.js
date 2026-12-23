/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './*.{js,ts,jsx,tsx}', './components/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  // On touch screens a tapped button would keep its hover colour afterwards.
  future: { hoverOnlyWhenSupported: true },
  theme: { extend: {} },
  plugins: []
};
