import { Noto_Sans_Telugu, Sora } from "next/font/google";
import { MetaPixel } from "@/components/landing/MetaPixel";
import { SITE } from "@/lib/landing/content";

const sora = Sora({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-sora" });
const telugu = Noto_Sans_Telugu({
  subsets: ["telugu"],
  weight: ["400", "500", "700", "800"],
  variable: "--font-telugu",
});

export default function LandingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${sora.variable} ${telugu.variable} min-h-screen bg-navy-950 font-te text-white`}>
      <MetaPixel pixelId={SITE.pixelId} />
      {children}
    </div>
  );
}
