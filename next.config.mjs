/** @type {import('next').NextConfig} */
const nextConfig = {
  // pdfjs e pdf-lib rodam somente no servidor/worker sem empacotamento
  serverExternalPackages: ["pdfjs-dist", "@prisma/client", "bcryptjs"],
  experimental: { serverActions: { bodySizeLimit: "200mb" } },
  // Só o build do aplicativo Windows (npm run desktop:build) gera o servidor "standalone".
  // O site e o Docker continuam usando o build normal (next start).
  // Usa outra pasta (.next-desktop) para não misturar com o build do site.
  ...(process.env.NEXT_OUTPUT_STANDALONE === "1" ? { output: "standalone", distDir: ".next-desktop" } : {}),
};
export default nextConfig;
