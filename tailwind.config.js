/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        mist: '#EAF4F1',
        ink: '#0F2B3A',
        muted: '#5B7280',
        teal: '#1FA38A',
        blue: '#2F6FDB',
        orange: '#F28C28',
        danger: '#D64545',
        line: '#DCE8E4',
        cream: '#FDE9D2',
        mint: '#D7F3EA',
        blush: '#F9D9D9',
      },
      fontFamily: {
        sans: ['Nunito', 'Arial', 'sans-serif'],
      },
      borderRadius: {
        xl2: '1.25rem',
      },
      boxShadow: {
        phone: '0 20px 60px rgba(15, 43, 58, 0.3)',
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        pulseRing: {
          to: { boxShadow: '0 0 0 22px rgba(214, 69, 69, 0)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.3s ease-out',
        'pulse-ring': 'pulseRing 1.2s infinite',
      },
    },
  },
  plugins: [],
}
