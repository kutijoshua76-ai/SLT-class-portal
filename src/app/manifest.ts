import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SLT Geology Class Portal — EKSU",
    short_name: "SLT Geology",
    description:
      "Official Class Portal for SLT Geology, Ekiti State University (EKSU), Nigeria.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f6fa",
    theme_color: "#9333ea",
    icons: [
      {
        src: "/slt-logo.jpg",
        sizes: "512x512",
        type: "image/jpeg",
      },
    ],
  };
}
