/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        midnight: {
          950: '#000000', // Pure black
          900: '#0A0A0A', // App background
          800: '#111111', // Panel background
          700: '#1A1A1A', // Hover states
          600: '#262626', // Borders
        },
        primary: {
          400: '#818CF8', // Soft indigo
          500: '#6366F1', // Primary indigo
          600: '#4F46E5', // Deep indigo
        }
      }
    },
  },
  plugins: [],
}

