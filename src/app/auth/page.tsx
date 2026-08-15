import type { Metadata } from "next";
import { AuthFlow } from "@/features/auth/components/AuthFlow";

import { Suspense } from "react";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AuthPage() {
  return (
    <Suspense>
      <AuthFlow />
    </Suspense>
  );
}
