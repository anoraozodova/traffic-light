const demo = process.env.NEXT_PUBLIC_DEMO === "1";

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@status-light/shared"],
  reactStrictMode: true,
  // Демо-сборка: статический сайт без бэкенда, ресурсы по относительным путям.
  ...(demo ? { output: "export", assetPrefix: ".", images: { unoptimized: true } } : {}),
};
export default nextConfig;
