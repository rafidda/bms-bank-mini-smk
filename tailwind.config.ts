import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        cloud: "#F4F9F8",
        cream: "#FAF9F4",
        mist: "#DCE7E5",
        emeraldDeep: "#0B3B36",
        emeraldDark: "#134E4A",
        tosca: {
          DEFAULT: "#0F766E",
          hover: "#0D9488",
          light: "#14B8A6",
          pastel: "#E6F7F5",
        },
        butter: {
          pastel: "#FEF9C3",
          border: "#FDE68A",
          text: "#854D0E",
        },
      },
      fontFamily: {
        sans: ["var(--font-jakarta)", "system-ui", "-apple-system", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
