export type PostHogClient = {
  init(key: string, opts: Record<string, unknown>): void;
  capture(event: string, properties?: Record<string, unknown>): void;
  __loaded?: boolean;
};

let clientPromise: Promise<PostHogClient | null> | null = null;

export function getPosthog(): Promise<PostHogClient | null> {
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return Promise.resolve(null);
  if (!clientPromise) {
    clientPromise = import("posthog-js").then(
      (m) => m.default as PostHogClient,
    );
  }
  return clientPromise;
}