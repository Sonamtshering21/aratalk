import type { MetadataRoute } from "next";

/** Web app manifest (/manifest.webmanifest): "Add to Home screen" / install. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    // Stable identity, so changing icons updates installed apps instead of
    // looking like a different app.
    id: "/",
    name: "AraTalk",
    short_name: "AraTalk",
    description: "An anonymous, text-only place for Bhutan to talk, like friends sharing a cup of Ara.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f5efe4",
    theme_color: "#f5efe4",
    // New file names whenever the icons change: installed apps notice the
    // changed manifest and fetch the new icons (built from public/brand/logo.png).
    icons: [
      { src: "/icons/logo-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/logo-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/logo-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/logo-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
