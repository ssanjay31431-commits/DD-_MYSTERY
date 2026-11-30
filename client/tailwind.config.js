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
          bg: '#07080C',
          navy: '#0A0E1C',
          surface: '#0F121B',
          surface2: '#151926',
          accent: '#7C5CFF',
          accentHover: '#8D71FF',
          sale: '#F43F5E'
        },
        brand: {
          dark: '#0f0c1b',
          card: '#18132a',
          cardHover: '#231b3c',
          border: '#2e254d',
          pink: '#ec4899',
          purple: '#8b5cf6',
          violet: '#7c3aed',
          gold: '#f59e0b',
          amber: '#fbbf24',
          cyan: '#06b6d4',
          neon: '#a855f7'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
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
        'pulse-glow': 'pulseGlow 2s infinite alternate',
        'float': 'float 3s ease-in-out infinite',
        'spin-slow': 'spin 12s linear infinite',
      },
      keyframes: {
        pulseGlow: {
          '0%': { boxShadow: '0 0 15px rgba(139, 92, 246, 0.4)' },
          '100%': { boxShadow: '0 0 30px rgba(236, 72, 153, 0.7)' }
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' }
        }
      }
    },
  },
  plugins: [],
}
