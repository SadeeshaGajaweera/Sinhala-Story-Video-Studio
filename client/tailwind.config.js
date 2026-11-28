/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sinhala: ['"Noto Sans Sinhala"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', '"Noto Sans Sinhala"', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#fdf4f4',
          100: '#fbe8e8',
          200: '#f8d5d6',
          300: '#f2b4b6',
          400: '#ea8488',
          500: '#dd575d',
          600: '#ca3a41',
          700: '#aa2c33',
          800: '#8d282e',
          900: '#75262b',
          950: '#400f12',
        }
      }
    },
  },
  plugins: [],
}
