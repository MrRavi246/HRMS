/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "var(--color-canvas, #F0F1F5)",
        background: "var(--color-bg, #F4F5F8)",
        card: "var(--color-card, #FFFFFF)",
        cardDark: "#161719",
        border: "var(--color-border, #E8EAEF)",
        input: "var(--input-border, #D1CFCA)",
        ring: "var(--accent, #18191E)",
        primary: {
          DEFAULT: "var(--primary, #18191E)",
          foreground: "var(--primary-fg, #FFFFFF)",
        },
        popover: {
          DEFAULT: "#FFFFFF",
          foreground: "#18191E",
        },
        primaryText: "var(--color-text-primary, #111318)",
        secondaryText: "var(--color-text-secondary, #7A8293)",
        darkPill: "#111214",
        brand: {
          50: "#ECFDF5",
          100: "#D1FAE5",
          200: "#A7F3D0",
          400: "#34D399",
          500: "#10B981",
          600: "#059669",
          700: "#047857",
        },
        brandBlue: {
          50: "#EFF6FF",
          100: "#DBEAFE",
          500: "#3B82F6",
          600: "#2563EB",
          700: "#1D4ED8",
        },
        brandLime: {
          50: "rgba(var(--accent-rgb, 163, 230, 53), 0.08)",
          100: "var(--accent-light, #ECFCCB)",
          200: "rgba(var(--accent-rgb, 163, 230, 53), 0.25)",
          400: "var(--accent, #A3E635)",
          500: "var(--accent-hover, #84CC16)",
          600: "var(--accent-active, #65A30D)",
          700: "var(--accent-dark, #4D7C0F)",
        },
        brandGreen: {
          50: "#F0FDF4",
          100: "#DCFCE7",
          500: "#22C55E",
          600: "#16A34A",
          700: "#15803D",
        },
        brandRed: {
          50: "#FEF2F2",
          100: "#FEE2E2",
          500: "#EF4444",
          600: "#DC2626",
          700: "#B91C1C",
        },
        accent: {
          50: "#F5F3FF",
          100: "#EDE9FE",
          500: "#8B5CF6",
          600: "#7C3AED",
          700: "#6D28D9",
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      borderRadius: {
        'xl': '14px',
        '2xl': '20px',
        '3xl': '26px',
        '4xl': '32px',
      },
      boxShadow: {
        'soft': '0 2px 10px rgba(0, 0, 0, 0.02), 0 1px 3px rgba(0, 0, 0, 0.03)',
        'soft-hover': '0 12px 24px -4px rgba(0, 0, 0, 0.05), 0 4px 8px -2px rgba(0, 0, 0, 0.02)',
        'dropdown': '0 16px 36px -4px rgba(17, 19, 24, 0.12), 0 6px 12px -2px rgba(17, 19, 24, 0.04)',
        'glass': '0 8px 32px 0 rgba(15, 23, 42, 0.06), inset 0 1px 0 0 rgba(255, 255, 255, 0.7)',
        'glass-sm': '0 2px 12px 0 rgba(15, 23, 42, 0.04), inset 0 1px 0 0 rgba(255, 255, 255, 0.9)',
        'glass-card': '0 4px 20px -2px rgba(0, 0, 0, 0.05), inset 0 1px 0 0 rgba(255, 255, 255, 0.6)',
      },
      transitionTimingFunction: {
        'spring': 'cubic-bezier(0.16, 1, 0.3, 1)',
        'spring-bouncy': 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
      letterSpacing: {
        'tightest': '-0.03em',
        'tighter': '-0.02em',
      }
    },
  },
  plugins: [],
}
