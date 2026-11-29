import type { MetadataRoute } from "next";

/** Web app manifest (/manifest.webmanifest): "Add to Home screen" / install. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AraTalk",
    short_name: "AraTalk",
    description: "An anonymous, text-only place for Bhutan to talk, like friends sharing a cup of Ara.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f5efe4",
    theme_color: "#f5efe4",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
