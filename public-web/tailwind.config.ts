import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Reference-exact tokens. Emerald green #01895B = primary CTA /
        // verified / success. Premium red #D20E1F = brand / urgent / badges.
        primary: {
          DEFAULT: '#01895B',
          50: '#ECFCF4',
          100: '#D4F4E4',
          600: '#02714A',
          700: '#02603F'
        },
        brand: {
          DEFAULT: '#D20E1F',
          50: '#FCECEC',
          100: '#F9D4D4',
          600: '#B00D18',
          700: '#8C0A13'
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
