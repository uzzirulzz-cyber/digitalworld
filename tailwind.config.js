/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        midnight: "#05080f",
        navy: "#09111f",
        silver: "#c5cedd",
        "silver-dim": "#7f8ca3",
        "electric-blue": "#38bdf8",
        "electric-red": "#f43f5e",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ["Manrope", "Inter", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 18px 50px rgba(0,0,0,.32)",
        glow: "0 0 30px rgba(56,189,248,.2)",
      },
      animation: {
        pulseDot: "pulseDot 1.5s ease-in-out infinite",
        fadeUp: "fadeUp .45s ease-out both",
      },
      keyframes: {
        pulseDot: { "0%,100%": { opacity: "1" }, "50%": { opacity: ".35" } },
        fadeUp: { from: { opacity: "0", transform: "translateY(12px)" }, to: { opacity: "1", transform: "translateY(0)" } },
      },
    },
  },
  plugins: [],
};
