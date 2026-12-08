import { createFileRoute } from "@tanstack/react-router";
import CrewApp from "@/components/crew/CrewApp";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Day Ones — Private Crew" },
    { name: "description", content: "Your people, your city, your next mission. A private crew experience." },
    { property: "og:title", content: "Day Ones — Private Crew" },
    { property: "og:description", content: "Stay linked with your inner circle. Missions, meetups, and memories in Beirut." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: CrewApp,
});
