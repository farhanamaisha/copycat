
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Copy Cat",
    short_name: "Copy Cat",
    description:
      "Your AI. Your Clone. Your World. Train your AI Clone and connect with others.",
    start_url: "/",
    display: "standalone",
    background_color: "#050508",
    theme_color: "#050508",
    orientation: "portrait",
    icons: [
      {
        src: "/copycat-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
