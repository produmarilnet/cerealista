import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Dourado do grão — cor da marca da Cerealista
        marca: {
          50: "#FBF7EB",
          100: "#F5EBC8",
          200: "#EBD58F",
          300: "#DDB956",
          400: "#CC9C2C",
          500: "#B3821B",
          600: "#946914",
          700: "#765213",
          800: "#5F4214",
          900: "#4F3714",
        },
      },
    },
  },
  plugins: [],
};

export default config;
