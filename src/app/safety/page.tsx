import type { Metadata } from "next";
import { LandingHeader } from "@/features/landing/components/LandingHeader";
import { SafetyContent } from "@/features/safety/components/SafetyContent";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Travel Safety on VOYAQ",
  description:
    "Safety built into VOYAQ: age gates, parent consent, verified profiles, data privacy, trip visibility controls, and reporting & moderation.",
  alternates: { canonical: "/safety" },
  openGraph: {
    title: "Travel Safety on VOYAQ | VOYAQ",
    description:
      "Age gates, parent consent, verified profiles, data privacy, trip visibility controls, and reporting.",
    images: [
      {
        url: `${SITE_URL}/og-image.png`,
        width: 1200,
        height: 630,
        alt: "VOYAQ — Plan trips. Together.",
      },
    ],
  },
};

export default function SafetyPage() {
  return (
    <>
      <div className="pt-4 px-4 max-w-[1200px] mx-auto w-full">
        <LandingHeader />
      </div>
      <SafetyContent />
    </>
  );
}
