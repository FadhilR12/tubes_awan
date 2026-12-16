// Design tokens (tabel ketentuan tugas) untuk Tailwind (dipakai lewat vite.config.js).
// Warna #2383E2 · #F7F6F3 · #FFFFFF · #37352F, font Inter (teks) & Poppins (judul),
// spacing kelipatan 8px, radius tombol/input 8px (rounded-lg), kartu 12px (rounded-xl).
export default {
  content: ["./*.html", "./js/**/*.js"],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: "#2383E2", hover: "#1B6FC4", soft: "#E9F2FC" },
        surface: "#F7F6F3",
        ink: { DEFAULT: "#37352F", muted: "rgba(55,53,47,.68)", subtle: "rgba(55,53,47,.5)" },
        line: { DEFAULT: "rgba(55,53,47,.14)", strong: "rgba(55,53,47,.24)" },
        danger: { DEFAULT: "#C4403B", soft: "#FBECEB" },
        success: { DEFAULT: "#2B7A4B", soft: "#E7F3EC" },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        display: ["Poppins", "Inter", "system-ui", "sans-serif"],
      },
      boxShadow: { card: "0 8px 24px rgba(55,53,47,.1)" },
    },
  },
  plugins: [
    ({ addBase }) =>
      addBase({
        body: { color: "#37352F", "-webkit-font-smoothing": "antialiased" },
        "h1, h2, h3": { fontFamily: "Poppins, Inter, sans-serif", fontWeight: "600", lineHeight: "1.2" },
        ":focus-visible": { outline: "2px solid #2383E2", outlineOffset: "2px" },
        "@media (prefers-reduced-motion: reduce)": {
          "*, ::before, ::after": { transition: "none !important", animation: "none !important" },
        },
      }),
  ],
};
