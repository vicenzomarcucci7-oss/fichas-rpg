/** @type {import('next').NextConfig} */
const nextConfig = {
  // pdfjs e pdf-lib rodam somente no servidor/worker sem empacotamento
  serverExternalPackages: ["pdfjs-dist", "@prisma/client", "bcryptjs"],
  experimental: { serverActions: { bodySizeLimit: "200mb" } },
};
export default nextConfig;
