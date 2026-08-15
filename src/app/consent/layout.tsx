import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Trip Consent Request",
  description:
    "A guardian approval is needed for this trip. Review the trip details and approve or reject the request.",
  alternates: { canonical: "/consent" },
};

export default function ConsentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}