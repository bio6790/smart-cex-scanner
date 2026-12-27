/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#f0b90b',
          dark: '#c7950a',
          light: '#ffd54d',
        },
        ink: {
          950: '#0b0e11',
          900: '#12161c',
          850: '#161b22',
          800: '#1c222b',
          700: '#2a323e',
          600: '#3a4452',
          500: '#5a6675',
          400: '#8a94a3',
          300: '#b6bfcb',
          200: '#d5dbe3',
          100: '#eef1f5',
        },
        up: '#16c784',
        down: '#ea3943',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.625rem', { lineHeight: '0.875rem' }],
      },
    },
  },
  plugins: [],
};
