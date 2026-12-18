import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Emerald green = primary CTA / verified / success (redesign Part 1).
        primary: {
          DEFAULT: '#10B981',
          50: '#ECFDF5',
          100: '#D1FAE5',
          600: '#059669',
          700: '#047857'
        },
        // Premium red = brand identity / urgent / blood badges / alerts.
        brand: {
          DEFAULT: '#D32F2F',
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
