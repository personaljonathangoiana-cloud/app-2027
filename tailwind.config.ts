import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        gold: { DEFAULT: "#D6A84F", light: "#F3D48B", soft: "#E3B85F", dark: "#9E7128", deep: "#5C4217" },
        ink: "#070707",
        panel: "#121212"
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        display: ["var(--font-montserrat)", "var(--font-inter)", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
        script: ["var(--font-script)", "cursive"]
      },
      boxShadow: {
        gold: "0 0 0 1px rgba(214,168,79,.25), 0 10px 30px -12px rgba(214,168,79,.35)",
        card: "0 20px 45px -25px rgba(0,0,0,.9)"
      }
    }
  },
  plugins: []
};
export default config;
