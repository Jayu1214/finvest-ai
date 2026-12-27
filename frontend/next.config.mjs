/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "standalone",
  async redirects() {
    return [
      {
        source: "/",
        destination: "/v3.html",
        permanent: false,
      },
    ];
  },
};
export default nextConfig;
