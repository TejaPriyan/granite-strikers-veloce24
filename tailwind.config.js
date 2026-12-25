/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'gs-gold': '#FFD700',
        'gs-pink': '#FF1493',
        'gs-blue': '#00BFFF',
        'gs-yellow': '#FFE100',
        'gs-dark': '#1a1a2e',
        'gs-mid': '#16213e',
        'gs-accent': '#0f3460',
      },
      fontFamily: {
        'game': ['"Orbitron"', 'monospace'],
        'hud': ['"Share Tech Mono"', 'monospace'],
      },
      animation: {
        'pulse-neon': 'pulseNeon 2s ease-in-out infinite',
        'glow': 'glow 1.5s ease-in-out infinite alternate',
        'slide-in': 'slideIn 0.5s ease-out',
        'shake': 'shake 0.3s ease-in-out',
      },
      keyframes: {
        pulseNeon: {
          '0%, 100%': { opacity: '1', textShadow: '0 0 10px #FFD700, 0 0 20px #FFD700' },
          '50%': { opacity: '0.8', textShadow: '0 0 20px #FFD700, 0 0 40px #FFD700, 0 0 60px #FFD700' },
        },
        glow: {
          '0%': { boxShadow: '0 0 5px #FF1493, 0 0 10px #FF1493' },
          '100%': { boxShadow: '0 0 10px #FF1493, 0 0 20px #FF1493, 0 0 30px #FF1493' },
        },
        slideIn: {
          '0%': { transform: 'translateY(20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '25%': { transform: 'translateX(-5px)' },
          '75%': { transform: 'translateX(5px)' },
        },
      },
    },
  },
  plugins: [],
};

