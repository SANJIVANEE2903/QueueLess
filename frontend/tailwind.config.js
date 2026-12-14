/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: {
          50: '#FDFBF7',
          100: '#F7F3EA',
          200: '#EFE8D8',
          300: '#E2D6BE',
        },
        forest: {
          50: '#EEF5F0',
          100: '#D6E8DC',
          200: '#AFD1BB',
          300: '#7FB493',
          400: '#4E9469',
          500: '#2D6A4F',
          600: '#1F4F3A',
          700: '#163B2B',
          800: '#0F2A1E',
          900: '#091A13',
        },
        charcoal: {
          50: '#F5F5F4',
          100: '#E7E6E3',
          200: '#D0CEC9',
          300: '#A8A59E',
          400: '#78746C',
          500: '#57534E',
          600: '#3D3A36',
          700: '#292724',
          800: '#1C1B19',
          900: '#121110',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Fraunces"', '"Plus Jakarta Sans"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        subtle: '0 1px 2px rgba(18, 17, 16, 0.04), 0 4px 12px rgba(18, 17, 16, 0.03)',
        card: '0 2px 8px rgba(18, 17, 16, 0.04), 0 12px 28px rgba(18, 17, 16, 0.04)',
      },
    },
  },
  plugins: [],
}
