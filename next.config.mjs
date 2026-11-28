export default {
  poweredByHeader: false,
  allowedDevOrigins: [
    "*.ngrok-free.app",
    "*.ngrok-free.dev",
  ],
  experimental: {
    cpus: 2,
    useTypeScriptCli: false,
    serverActions: {
      allowedOrigins: ["*.ngrok-free.app", "*.ngrok-free.dev"],
    },
  },
};
