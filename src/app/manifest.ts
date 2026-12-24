import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Chaliyam — Hyper-Local Digital Ecosystem",
    short_name: "Chaliyam",
    description: "Offline-first POS, local directory, marketplace, jobs, rentals, transport & tourism hub for Chaliyam, Kozhikode.",
    start_url: "/",
    display: "standalone",
    background_color: "#F7F5F0",
    theme_color: "#0E5A68",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/images/chaliyam-logo.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
