import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["Segoe UI", "Inter", "system-ui", "sans-serif"],
        body: ["Segoe UI", "Inter", "system-ui", "sans-serif"],
      },
      colors: {
        forge: {
          950: "#070B14",
          900: "#0B1120",
          850: "#121A2A",
          800: "#172236",
          700: "#25324A",
          600: "#425372",
          500: "#6A7D9D",
          400: "#8FA5C7",
          300: "#B1C6E7",
          accent: "#5DE4C7",
          amber: "#FFB454",
          rose: "#FF5C7C",
          blue: "#67B7FF"
        }
      },
      boxShadow: {
        panel: "0 20px 60px rgba(0, 0, 0, 0.35)",
        soft: "0 10px 30px rgba(5, 10, 20, 0.35)",
      },
      borderRadius: {
        xl2: "1.5rem",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-up": "fade-up 350ms ease-out",
      },
    },
  },
  plugins: [require("@tailwindcss/forms")],
} satisfies Config;

