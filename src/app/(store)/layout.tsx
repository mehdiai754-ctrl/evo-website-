import { Suspense, type ReactNode } from "react";
import { Analytics, ConsentBanner } from "@/components/store/consent-banner";
import { getTrackingConfig } from "@/server/data";
import { AnnouncementBar, Footer, Header } from "@/components/store/shell";

export default function StoreLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <a href="#main" className="eyebrow sr-only z-50 bg-ink p-3 text-paper focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <AnnouncementBar />
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
      <ConsentBanner />
      <Suspense fallback={null}>
        <Tracking />
      </Suspense>
    </>
  );
}

async function Tracking() {
  return <Analytics config={await getTrackingConfig()} />;
}
