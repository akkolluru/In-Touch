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
          950: '#171717', // Warm dark background
          900: '#1C1C1C', // App background
          800: '#222222', // Panel background
          700: '#2A2A2A', // Hover states
          600: '#333333', // Borders
        },
        primary: {
          400: '#D9E2D8', // Dimmer sage
          500: '#EAECE3', // Main sage accent
          600: '#F5F7F0', // Lightest sage
        }
      }
    },
  },
  plugins: [],
}

