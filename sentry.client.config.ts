import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 0.3,
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
  enabled: !!process.env.NEXT_PUBLIC_SENTRY_DSN,
  integrations: [
    Sentry.replayIntegration({
      maskAllText: true,
      blockAllMedia: true,
      maskAllInputs: true,
    }),
  ],
  beforeSend(event: Sentry.ErrorEvent) {
    if (event.request) {
      delete event.request.cookies;
    }
    if (event.extra) {
      for (const key of Object.keys(event.extra)) {
        if (/token|email|phone|password|secret/i.test(key)) {
          delete event.extra[key];
        }
      }
    }
    return event;
  },
});
