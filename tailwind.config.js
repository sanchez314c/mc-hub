/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/renderer/**/*.{html,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Neo-Noir Glass Monitor palette
        teal: {
          DEFAULT: '#5eead4',
          dark: '#14b8a6',
          glow: '#2dd4bf',
          muted: '#0d9488'
        },
        ink: {
          900: '#05080a',
          800: '#0a0e12',
          700: '#0f1419',
          600: '#131a21',
          500: '#1a242d',
          400: '#2a3a47',
          300: '#3d5161'
        },
        glass: {
          panel: 'rgba(15, 20, 25, 0.72)',
          edge: 'rgba(94, 234, 212, 0.12)',
          hover: 'rgba(94, 234, 212, 0.06)'
        }
      },
      fontFamily: {
        mono: ['"JetBrains Mono"', '"Fira Code"', 'Menlo', 'monospace'],
        sans: ['-apple-system', 'BlinkMacSystemFont', 'system-ui', 'sans-serif']
      },
      boxShadow: {
        glass: '0 8px 32px 0 rgba(0, 0, 0, 0.6), inset 0 1px 0 0 rgba(94, 234, 212, 0.08)',
        'glass-lg': '0 16px 48px 0 rgba(0, 0, 0, 0.75), inset 0 1px 0 0 rgba(94, 234, 212, 0.1)',
        'teal-glow': '0 0 24px rgba(94, 234, 212, 0.25)'
      },
      backdropBlur: {
        glass: '16px'
      },
      animation: {
        'pulse-glow': 'pulse-glow 2s ease-in-out infinite',
        'fade-in': 'fade-in 200ms ease-out',
        'slide-up': 'slide-up 240ms ease-out'
      },
      keyframes: {
        'pulse-glow': {
          '0%, 100%': { opacity: '0.55', boxShadow: '0 0 12px rgba(94, 234, 212, 0.4)' },
          '50%': { opacity: '1', boxShadow: '0 0 24px rgba(94, 234, 212, 0.7)' }
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' }
        },
        'slide-up': {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' }
        }
      }
    }
  },
  plugins: []
};
