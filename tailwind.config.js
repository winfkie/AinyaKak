/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: '#17443D',
        sage: '#4F756B',
        soft: '#C49A63',
        mint: '#E9E1D4',
        paper: '#F7F5F0',
        ink: '#242F2C',
      },
      fontFamily: { sans: ['Inter', 'sans-serif'], display: ['Inter', 'sans-serif'] },
      boxShadow: { card: '0 12px 40px rgba(36, 47, 44, .07)' },
    },
  },
  plugins: [],
}
