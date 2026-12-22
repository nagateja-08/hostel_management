/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F8F9F6',
        surface: '#FFFFFF',
        forest: {
          DEFAULT: '#174C3C',
          hover: '#123D30',
          tint: '#EAF3ED',
          border: '#CFE2D5',
        },
        charcoal: '#202522',
        muted: '#777F79',
        border: '#E7EAE6',
        amber: {
          accent: '#D99A32',
          tint: '#FDF6E9',
          border: '#F3DFB8',
          text: '#9C6A15',
        },
        danger: {
          accent: '#C94C4C',
          tint: '#FBEFEF',
          border: '#F1CECE',
          text: '#A23333',
        },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
