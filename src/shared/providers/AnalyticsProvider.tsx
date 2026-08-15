"use client";

import { Suspense, useEffect, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { getPosthog } from "@/shared/lib/posthog";

const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://app.posthog.com";

function PostHogInit() {
  useEffect(() => {
    if (!POSTHOG_KEY) return;
    let cancelled = false;
    getPosthog().then((posthog) => {
      if (cancelled || !posthog) return;
      if (!posthog.__loaded) {
        posthog.init(POSTHOG_KEY, {
          api_host: POSTHOG_HOST,
          person_profiles: "identified_only",
          capture_pageview: false,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}

function PageViewTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!POSTHOG_KEY) return;
    getPosthog().then((posthog) => {
      if (posthog?.__loaded) {
        posthog.capture("$pageview", { $current_url: pathname + searchParams.toString() });
      }
    });
  }, [pathname, searchParams]);

  return null;
}

export function AnalyticsProvider({ children }: { children: ReactNode }) {
  return (
    <>
      <PostHogInit />
      <Suspense>
        <PageViewTracker />
      </Suspense>
      {children}
    </>
  );
}
