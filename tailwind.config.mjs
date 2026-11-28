import animate from "tailwindcss-animate";
const colors = {
  background: "var(--sheet)",
  foreground: "var(--ink)",
  border: "var(--line)",
  input: "var(--line)",
  ring: "var(--accent)",
  popover: { DEFAULT: "var(--sheet)", foreground: "var(--ink)" },
  muted: { DEFAULT: "var(--ground)", foreground: "var(--dim)" },
  accent: { DEFAULT: "var(--ground)", foreground: "var(--ink)" },
  primary: { DEFAULT: "var(--accent)", foreground: "#fff" },
  sidebar: {
    DEFAULT: "var(--sheet)",
    foreground: "var(--ink)",
    accent: "var(--ground)",
    "accent-foreground": "var(--ink)",
    border: "var(--line)",
    ring: "var(--accent)",
  },
};
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: { colors } },
  plugins: [animate],
};
