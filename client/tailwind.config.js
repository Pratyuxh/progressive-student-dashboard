/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['DM Sans', 'system-ui', 'sans-serif'],
        display: ['Outfit', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: { 950: '#0c1222', 900: '#121a2e', 800: '#1a2540' },
        accent: { DEFAULT: '#6366f1', muted: '#818cf8' },
      },
    },
  },
  plugins: [],
};
