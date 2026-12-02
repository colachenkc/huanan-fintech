import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // 分享對話可以上傳截圖（前端會先縮圖，這裡留足夠的空間）
    serverActions: { bodySizeLimit: "8mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
