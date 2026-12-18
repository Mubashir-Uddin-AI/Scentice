import type { Config } from 'tailwindcss';
import tailwindcssAnimate from 'tailwindcss-animate';

const config: Config = {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    container: {
      center: true,
      padding: {
        DEFAULT: '1.25rem',
        md: '2rem',
        lg: '5rem',
      },
      screens: {
        '2xl': '1440px',
      },
    },
    extend: {
      maxWidth: {
        container: '1440px',
      },
      fontFamily: {
        serif: ["'Cormorant Garamond'", "'Playfair Display'", 'Georgia', 'serif'],
        display: ["'Cormorant Garamond'", "'Playfair Display'", 'Georgia', 'serif'],
        sans: ["'Inter'", 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      colors: {
        // Semantic shadcn/ui colors mapped via CSS variables (supports Obsidian & Ivory surfaces)
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },

        // Explicit Scentice Obsidian Dark Surface tokens
        obsidian: {
          bg: '#070709',
          surface: '#0E0E12',
          card: '#141419',
          text: '#F5F2EB',
          muted: '#A19B91',
        },

        // Explicit Scentice Warm Editorial Ivory Surface tokens
        ivory: {
          bg: '#FAF8F5',
          surface: '#F5F2EB',
          elevated: '#FFFFFF',
          ink: '#1C1917',
          muted: '#57534E',
          border: '#E5E0D8',
        },

        // Champagne Gold accents
        gold: {
          primary: '#D4AF37',
          hover: '#E3C35A',
          ink: '#9A7414',
          accent: '#D4AF37',
        },

        // Semantic Status Tokens
        status: {
          success: 'var(--status-success)',
          warning: 'var(--status-warning)',
          error: 'var(--status-error)',
          info: 'var(--status-info)',
        },
      },
      borderRadius: {
        none: '0px',
        xs: '0.125rem',
        pill: '9999px',
        sm: '0.25rem',
        DEFAULT: '0.5rem',
        md: '0.5rem',
        lg: '0.5rem',
        xl: '0.75rem',
        '2xl': '1rem',
        full: '9999px',
      },
      zIndex: {
        '60': '60',
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
      },
    },
  },
  plugins: [tailwindcssAnimate],
};

export default config;
