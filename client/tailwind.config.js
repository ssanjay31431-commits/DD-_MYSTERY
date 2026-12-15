/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        christmas: {
          midnight: '#07152F',
          winter: '#153C75',
          ice: '#9CEBFF',
          red: '#E50925',
          redDark: '#B1061C',
          gold: '#FFC857',
          goldDark: '#E69F1C',
          snow: '#FFFFFF',
          pine: '#0F3D3E',
        },
        store: {
          bg: '#07152F',
          navy: '#0B1E42',
          surface: '#0E244D',
          surface2: '#153C75',
          accent: '#E50925',
          accentHover: '#FF1E3C',
          sale: '#E50925'
        },
        brand: {
          dark: '#07152F',
          card: '#0D224A',
          cardHover: '#153C75',
          border: 'rgba(156, 235, 255, 0.22)',
          pink: '#E50925',
          purple: '#153C75',
          violet: '#1D4ED8',
          gold: '#FFC857',
          amber: '#FFC857',
          cyan: '#9CEBFF',
          neon: '#9CEBFF'
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['Outfit', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        festive: ['Fredoka', 'Outfit', 'system-ui', 'sans-serif'],
        accent: ['Outfit', 'system-ui', 'sans-serif']
      },
      borderRadius: {
        'card': '18px',
        'panel': '24px'
      },
      transitionTimingFunction: {
        'out-expo': 'cubic-bezier(0.22, 1, 0.36, 1)'
      },
      animation: {
        'pulse-glow': 'pulseGlow 2.4s ease-in-out infinite alternate',
        'float': 'float 4s ease-in-out infinite',
        'float-slow': 'floatSlow 6s ease-in-out infinite',
        'spin-slow': 'spin 18s linear infinite',
        'twinkle': 'twinkle 2.8s ease-in-out infinite alternate',
      },
      keyframes: {
        pulseGlow: {
          '0%': { boxShadow: '0 0 18px rgba(255, 200, 87, 0.35), 0 0 36px rgba(229, 9, 37, 0.25)' },
          '100%': { boxShadow: '0 0 30px rgba(255, 200, 87, 0.65), 0 0 56px rgba(156, 235, 255, 0.35)' }
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' }
        },
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px) rotate(0deg)' },
          '50%': { transform: 'translateY(-14px) rotate(2deg)' }
        },
        twinkle: {
          '0%': { opacity: 0.45, transform: 'scale(0.92)' },
          '100%': { opacity: 1, transform: 'scale(1.08)' }
        }
      }
    },
  },
  plugins: [],
}
