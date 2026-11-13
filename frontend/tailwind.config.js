/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        najdi: {
          dark: '#0F2A1D',      // Deep heritage green
          green: '#1B4332',     // Primary heritage green
          lightgreen: '#2D6A4F',
          gold: '#C69214',      // Heritage gold
          sand: '#D4A373',      // Najdi sandstone
          brown: '#8C533C',     // Earthen mudbrick brown
          terracotta: '#BC6C25',
          cream: '#FAF7F2',     // Warm off-white
          border: '#E8DFD1',
          card: '#FFFFFF',
          muted: '#6C757D',
        },
        damage: {
          crack: '#E63946',
          moisture: '#1D3557',
          erosion: '#E76F51',
          loss: '#C85A17',
          plaster: '#E9C46A',
          resolved: '#2A9D8F',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

