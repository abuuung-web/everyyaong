import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_KR, Jua } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";

const plex = IBM_Plex_Sans_KR({ weight: ["400", "600"], variable: "--font-plex", preload: false });
const jua = Jua({ weight: "400", variable: "--font-jua", preload: false });

export const metadata: Metadata = {
  title: "에브리야옹",
  description: "전북대학교 고양이를 찍어 올리고 지도에서 함께 봐요",
};

export const viewport: Viewport = { themeColor: "#1f6b47", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${plex.variable} ${jua.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
