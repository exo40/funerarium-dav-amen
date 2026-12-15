import type { Config } from 'tailwindcss';

// Palette relevée sur les maquettes (vert profond + jaune + fond crème)
const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          950: '#052d16',
          900: '#073e1e', // barre latérale, titres
          800: '#0b4d27',
          700: '#136a37',
          100: '#e3efe6',
          50: '#f0f6f1',
        },
        gold: { DEFAULT: '#f5c400', dark: '#8a6a00', soft: '#fdf3cc' },
        cream: 'var(--c-bg)',
        ink: { DEFAULT: 'var(--c-text)', soft: 'var(--c-muted)' },
        line: 'var(--c-line)',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-serif)', 'Georgia', 'serif'],
      },
      boxShadow: { card: '0 1px 2px rgba(7,62,30,.04)' },
    },
  },
  plugins: [],
};
export default config;
