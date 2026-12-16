/* SchoolIQ Minimal Live Service Worker (passthrough for full real-time parity & cookie safety) */
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Always let browser fetch live from server so auth cookies, OMR scans, PDFs, and CRM stay 100% live.
});
