/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F7F8FA',
        surface: '#FFFFFF',
        ink: '#17202A',
        muted: '#667085',
        free: { DEFAULT: '#19A974', mid: '#4FBE95', low: '#8FCFB5' },
        garage: '#2563EB',
        coin: '#F5B700',
        danger: '#E5484D',
        hairline: '#E6E9EF',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      borderRadius: { xl: '14px', '2xl': '18px' },
      boxShadow: {
        card: '0 1px 2px rgba(23,32,42,0.06), 0 4px 16px rgba(23,32,42,0.06)',
        sheet: '0 -8px 32px rgba(23,32,42,0.12)',
        fab: '0 6px 20px rgba(25,169,116,0.35)',
      },
      keyframes: {
        'sheet-up': { from: { transform: 'translateY(100%)' }, to: { transform: 'translateY(0)' } },
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'toast-in': { from: { opacity: '0', transform: 'translateY(-8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
      },
      animation: {
        'sheet-up': 'sheet-up .22s cubic-bezier(.32,.72,0,1)',
        'fade-in': 'fade-in .18s ease-out',
        'toast-in': 'toast-in .18s ease-out',
      },
    },
  },
  plugins: [],
}
