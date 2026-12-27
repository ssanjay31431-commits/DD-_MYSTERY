/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        store: {
          bg: '#FFFFFF',
          soft: '#F5F6F8',
          surface: '#FFFFFF',
          surface2: '#F3F4F6',
          ink: '#111111',
          muted: '#6B7280',
          accent: '#111111',
          accentHover: '#262626',
          periwinkle: '#6D7AB2',
          trust: '#00B67A',
          sale: '#E11D48'
        },
        brand: {
          dark: '#111111',
          card: '#FFFFFF',
          cardHover: '#F9FAFB',
          border: '#E5E7EB',
          pink: '#111111',
          purple: '#6D7AB2',
          violet: '#5865A8',
          gold: '#D97706',
          amber: '#F59E0B',
          cyan: '#0284C7',
          neon: '#6D7AB2'
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        accent: ['Inter', 'system-ui', 'sans-serif']
      },
      borderRadius: {
        'card': '16px',
        'panel': '24px'
      },
      transitionTimingFunction: {
        'out-expo': 'cubic-bezier(0.22, 1, 0.36, 1)'
      },
      animation: {
        'float': 'float 3s ease-in-out infinite',
        'spin-slow': 'spin 12s linear infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' }
        }
      }
    },
  },
  plugins: [],
}
