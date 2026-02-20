/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        felt: '#0d5e2e',
        'felt-dark': '#0a4a24',
      },
    },
  },
  plugins: [],
};
