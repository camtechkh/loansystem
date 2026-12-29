/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "bcryptjs"],
  typescript: { ignoreBuildErrors: false },
};
export default nextConfig;
