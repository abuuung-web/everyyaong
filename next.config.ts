import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 개발용 버튼이 아래쪽 탭을 가리지 않게 끈다.
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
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
