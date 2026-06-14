/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        base: '#0D1117',
        surface: '#161B22',
        elevated: '#1C2128',
        hover: '#21262D',
        border: '#30363D',
        'border-subtle': '#21262D',
        accent: '#00D4AA',
        'accent-muted': '#00D4AA1A',
        'text-primary': '#E6EDF3',
        'text-secondary': '#8B949E',
        'text-tertiary': '#484F58',
        danger: '#F85149',
        'danger-muted': '#F851491A',
        success: '#3FB950',
        'success-muted': '#3FB9501A',
        warning: '#D29922',
        'warning-muted': '#D299221A',
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
}
