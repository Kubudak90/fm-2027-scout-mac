/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        fm: {
          bg: "#0c0f17",
          card: "#141923",
          border: "#1f293d",
          hover: "#1a2234",
          accent: "#00f0ff",
          green: "#00e676",
          blue: "#2979ff",
          gold: "#ffd600",
          purple: "#7c4dff",
          red: "#ff1744"
        }
      }
    },
  },
  plugins: [],
}
