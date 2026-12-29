/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: [
    "./src/**/*.{ts,tsx,html}",
    "../03-components/**/*.md",
    "../04-blocks/**/*.md",
    "../06-templates/**/*.tsx",
    "../reference/screens/**/*.tsx",
    "../products/*/{components,blocks,templates,pages,stories,.storybook}/**/*.{ts,tsx}",
    "../output/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        border: "hsl(var(--border))",
        "border-hairline": "hsl(var(--border-hairline, var(--border)))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          hover: "hsl(var(--primary-hover))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          hover: "hsl(var(--destructive-hover))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        surface: {
          subtle: "hsl(var(--surface-subtle))",
          hover: "hsl(var(--surface-hover, var(--surface-subtle)))",
          panel: "hsl(var(--surface-panel))",
          code: "hsl(var(--surface-code))",
          "code-foreground": "hsl(var(--surface-code-foreground))",
          "code-border": "hsl(var(--surface-code-border))",
        },
        sidebar: {
          bg: "hsl(var(--sidebar-bg))",
          active: "hsl(var(--sidebar-active))",
        },
        promo: {
          fg: "var(--promo-fg)",
          bg: "var(--promo-bg)",
          border: "var(--promo-border)",
          "hot-fg": "var(--promo-hot-fg)",
          "hot-bg": "var(--promo-hot-bg)",
          "free-fg": "var(--promo-free-fg)",
        },
        status: {
          success: {
            fg: "var(--status-success-fg)",
            bg: "var(--status-success-bg)",
            border: "var(--status-success-border)",
          },
          warning: {
            fg: "var(--status-warning-fg)",
            bg: "var(--status-warning-bg)",
            border: "var(--status-warning-border)",
          },
          info: {
            fg: "var(--status-info-fg)",
            bg: "var(--status-info-bg)",
            border: "var(--status-info-border)",
          },
          danger: {
            fg: "var(--status-danger-fg)",
            bg: "var(--status-danger-bg)",
            border: "var(--status-danger-border)",
          },
          neutral: {
            fg: "var(--status-neutral-fg)",
            bg: "var(--status-neutral-bg)",
            border: "var(--status-neutral-border)",
          },
          running: {
            fg: "var(--status-running-fg)",
            bg: "var(--status-running-bg)",
          },
          pending: {
            fg: "var(--status-pending-fg)",
            bg: "var(--status-pending-bg)",
          },
          processing: {
            fg: "var(--status-processing-fg)",
            bg: "var(--status-processing-bg)",
          },
          error: {
            fg: "var(--status-error-fg)",
            bg: "var(--status-error-bg)",
          },
          paused: {
            fg: "var(--status-paused-fg)",
            bg: "var(--status-paused-bg)",
          },
          scaled: {
            fg: "var(--status-scaled-to-zero-fg)",
            bg: "var(--status-scaled-to-zero-bg)",
          },
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        chip: "var(--radius-chip)",
        control: "var(--radius-control)",
        card: "var(--radius-card)",
        panel: "var(--radius-panel)",
        popover: "var(--radius-popover)",
        composer: "var(--radius-composer)",
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        serif: ["var(--font-serif)"],
        mono: ["var(--font-mono)"],
      },
      fontSize: {
        micro: ["var(--text-micro)", { lineHeight: "1.2" }],
        caption: ["var(--text-caption)", { lineHeight: "1.35" }],
        label: ["var(--text-label)", { lineHeight: "1.4" }],
        body: ["var(--text-body)", { lineHeight: "1.5" }],
        title: ["var(--text-title)", { lineHeight: "1.35" }],
        heading: ["var(--text-heading)", { lineHeight: "1.25" }],
        display: ["var(--text-display)", { lineHeight: "1.15" }],
      },
      fontWeight: {
        emphasis: "var(--font-weight-emphasis)",
        "token-medium": "var(--font-weight-medium)",
        button: "var(--font-weight-button)",
      },
      height: {
        control: "var(--control-height)",
        button: "var(--button-height)",
        toolbar: "var(--toolbar-height)",
      },
      maxWidth: {
        container: "var(--container-max-width)",
      },
      boxShadow: {
        low: "var(--shadow-low)",
        med: "var(--shadow-med)",
        high: "var(--shadow-high)",
        composer: "var(--shadow-composer)",
        "composer-focus": "var(--shadow-composer-focus)",
      },
      minHeight: {
        control: "var(--control-height)",
        button: "var(--button-height)",
        toolbar: "var(--toolbar-height)",
        composer: "var(--composer-min-height)",
      },
      transitionDuration: {
        fast: "var(--duration-fast)",
        normal: "var(--duration-normal)",
        slow: "var(--duration-slow)",
        panel: "var(--duration-panel)",
      },
      transitionTimingFunction: {
        smooth: "var(--ease-smooth)",
      },
    },
  },
  plugins: [],
};
