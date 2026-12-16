import type { Metadata, Viewport } from "next";
import { Gothic_A1 } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";

const gothic = Gothic_A1({ weight: ["400", "500", "700"], variable: "--font-gothic", preload: false });

export const metadata: Metadata = {
  title: "에브리야옹",
  description: "전북대학교 고양이를 찍어 올리고 지도에서 함께 봐요",
};

export const viewport: Viewport = { themeColor: "#f4efe6", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${gothic.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
