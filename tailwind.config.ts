import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef4ff",
          100: "#d9e6ff",
          500: "#3563e9",
          600: "#2a4fc4",
          700: "#213e9c",
        },
      },
    },
  },
  plugins: [],
};

export default config;
