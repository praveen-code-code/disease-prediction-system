/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        diabetes: { light: "#5eead4", DEFAULT: "#14b8a6", dark: "#0d9488" },
        heart:    { light: "#93c5fd", DEFAULT: "#3b82f6", dark: "#2563eb" },
        parkinsons:{ light: "#c4b5fd", DEFAULT: "#8b5cf6", dark: "#7c3aed" },
      },
    },
  },
  plugins: [],
};
