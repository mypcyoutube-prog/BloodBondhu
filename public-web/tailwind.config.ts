import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#C62828',
          50: '#FDECEA',
          100: '#F9D4D0',
          600: '#B71C1C',
          700: '#8E1414'
        }
      },
      fontFamily: {
        sans: ['"Hind Siliguri"', '"Noto Sans Bengali"', 'system-ui', 'sans-serif']
      },
      borderRadius: {
        lg: '0.75rem'
      }
    }
  },
  plugins: []
} satisfies Config;
