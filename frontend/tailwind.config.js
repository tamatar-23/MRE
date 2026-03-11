/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                obsidian: {
                    950: '#030508',
                    900: '#06090f',
                    800: '#0b1020',
                    700: '#101828',
                    600: '#162033',
                },
                navy: '#000080',
                'navy-light': '#0000b3',
                slate: '#6D8196',
                'ice-blue': '#ADD8E6',
                snow: '#FFFAFA',
                neon: {
                    purple: '#ADD8E6',
                    'purple-dim': '#000080',
                    'purple-glow': '#6D8196',
                    cyan: '#ADD8E6',
                    'cyan-dim': '#6D8196',
                    pink: '#8bbecf',
                }
            },
            fontFamily: {
                sans: ['Inter', 'system-ui', 'sans-serif'],
                display: ['Inter', 'system-ui', 'sans-serif'],
            },
            animation: {
                'fade-up': 'fadeUp 0.5s ease forwards',
                'pulse-slow': 'pulse 3s ease-in-out infinite',
                'shimmer': 'shimmer 2s linear infinite',
                'glow-pulse': 'glowPulse 2s ease-in-out infinite',
                'float': 'float 6s ease-in-out infinite',
            },
            keyframes: {
                fadeUp: {
                    '0%': { opacity: '0', transform: 'translateY(20px)' },
                    '100%': { opacity: '1', transform: 'translateY(0)' },
                },
                shimmer: {
                    '0%': { backgroundPosition: '-200% 0' },
                    '100%': { backgroundPosition: '200% 0' },
                },
                glowPulse: {
                    '0%, 100%': { boxShadow: '0 0 20px rgba(0,0,128,0.3)' },
                    '50%': { boxShadow: '0 0 40px rgba(0,0,128,0.5), 0 0 80px rgba(173,216,230,0.15)' },
                },
                float: {
                    '0%, 100%': { transform: 'translateY(0px)' },
                    '50%': { transform: 'translateY(-10px)' },
                }
            },
            backdropBlur: {
                xs: '2px',
            }
        },
    },
    plugins: [],
}
