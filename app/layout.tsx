import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import "./level1-look.css";
import "./quiz-premium.css";
import "./reliq-adult.css";
import { brandBody, brandHeading } from "@/lib/brand-fonts";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { GlobalTapFeedback } from "@/components/GlobalTapFeedback";
import { FullscreenKeeper, FullscreenToggle } from "@/components/FullscreenToggle";
import DemoPreviewBanner from "@/components/demo/DemoPreviewBanner";
import GemRevealHost from "@/components/gems/GemRevealHost";
import ChronoCrystalReveal from "@/components/chronorok/ChronoCrystalReveal";
import StreakRewardReveal from "@/components/streak/StreakRewardReveal";
import { XpRewardReveal } from "@/components/quests/QuestParts";
import FinishFxAttribute from "@/components/finish/FinishFxAttribute";
import OnlinePresence from "@/components/OnlinePresence";
import UsageHeartbeat from "@/components/UsageHeartbeat";
import SchoolsOutGate from "@/components/student/SchoolsOutGate";

export const metadata: Metadata = {
  title: "RELIQ — Explore. Learn. Collect.",
  description: "Explore curriculum Realms, learn at your own pace and collect RELIQS. RELIQ by BrightUp Education.",
  applicationName: "RELIQ",
  openGraph: {
    title: "RELIQ — Explore. Learn. Collect.",
    description: "Explore curriculum Realms, learn at your own pace and collect RELIQS. RELIQ by BrightUp Education.",
    siteName: "RELIQ",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "RELIQ — Explore. Learn. Collect.",
    description: "Explore curriculum Realms, learn at your own pace and collect RELIQS. RELIQ by BrightUp Education.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${brandHeading.variable} ${brandBody.variable}`}>
      <body className="antialiased">
        <ErrorBoundary>
          <GlobalTapFeedback />
          <FinishFxAttribute />
          <OnlinePresence />
          <UsageHeartbeat />
          <FullscreenToggle />
          <FullscreenKeeper />
          <Suspense fallback={null}>
            <DemoPreviewBanner />
          </Suspense>
          {children}
          <GemRevealHost />
          <ChronoCrystalReveal />
          <StreakRewardReveal />
          <XpRewardReveal />
          {(process.env.VERCEL_ENV !== "production" || process.env.RELIQ_HOME_LAUNCH === "true") && <SchoolsOutGate />}
        </ErrorBoundary>
      </body>
    </html>
  );
}
