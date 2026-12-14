/** Палитра, шрифты и радиусы — строго из брендинг.html (:root). */
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        light: '#F6F7F9',
        graphite: '#14171C',
        dark: '#0E1116',
        signal: '#F43B39',
        ink: { DEFAULT: '#14171C', 2: '#5b616b', 3: '#8a9099' },
        line: { DEFAULT: '#dfe2e7', 2: '#eceef1' },
      },
      fontFamily: {
        ui: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', '"Inter"', '"Segoe UI"', 'Roboto', 'var(--he-font)', 'sans-serif'],
        mono: ['"SF Mono"', 'ui-monospace', 'Menlo', 'Consolas', 'monospace'],
      },
      borderRadius: { card: '22px', panel: '32px', pill: '980px' },
      maxWidth: { wrap: '1080px' },
      transitionTimingFunction: { brand: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    },
  },
  plugins: [],
};
