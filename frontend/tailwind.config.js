/** @type {import('tailwindcss').Config} */

// "Floodlit pitch" identity.
// slate  -> turf ink: green-black neutrals for every surface and text level
// cyan   -> chalk: the white of pitch markings, used as the primary accent
// indigo -> current ability (cool blue), amber -> potential / yellow card,
// emerald -> projection / healthy, rose -> injury / red card
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Barlow', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        // numbers, codes and paths: condensed, tabular — squad-number feel
        mono: ['"Barlow Condensed"', 'Barlow', 'sans-serif'],
        display: ['"Barlow Condensed"', 'Barlow', 'sans-serif'],
      },
      borderRadius: {
        DEFAULT: '3px',
        md: '4px',
        lg: '5px',
        xl: '6px',
        '2xl': '8px',
      },
      colors: {
        slate: {
          50: '#F4F7F0',
          100: '#E9EEE4',
          200: '#D2DACD',
          300: '#B3BFAF',
          400: '#8B9A89',
          500: '#667665',
          600: '#4A5A4D',
          700: '#33433B',
          800: '#22302A',
          850: '#1A2621',
          900: '#141E1A',
          950: '#0D1512',
        },
        cyan: {
          50: '#FFFFFF',
          100: '#FBFCF8',
          200: '#F7F9F2',
          300: '#F1F4EA',
          400: '#E8EDDF',
          500: '#DDE4D2',
          600: '#C3CDB6',
          700: '#74846F',
          800: '#4B5B4D',
          900: '#2C3B33',
          950: '#1D2923',
        },
        indigo: {
          50: '#EEF5FD',
          100: '#DCEAFA',
          200: '#BCD6F4',
          300: '#96BEEC',
          400: '#74A6E2',
          500: '#588DD3',
          600: '#4273B8',
          700: '#335A93',
          800: '#27436D',
          900: '#1C304D',
          950: '#142236',
        },
      },
    },
  },
  plugins: [],
};
