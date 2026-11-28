export type SystemAlert = {
  key: string;
  category: string;
  severity: "critical" | "warning" | "info";
  title: string;
  description: string;
  href: string;
  action: string;
};
