import { createFileRoute, redirect } from "@tanstack/react-router";

// The campus is a hand-written static three.js page (public/campus.html) that
// must reach the browser untouched by the bundler, so the site root only
// forwards to it.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ href: "/campus.html", statusCode: 302 });
  },
  head: () => ({
    meta: [
      { title: "MEC Campus 3D — Mymensingh Engineering College" },
      {
        name: "description",
        content:
          "Interactive 3D campus of Mymensingh Engineering College: walk around, enter buildings, take a drone tour.",
      },
      { property: "og:title", content: "MEC Campus 3D — Mymensingh Engineering College" },
      {
        property: "og:description",
        content:
          "Interactive 3D campus of Mymensingh Engineering College: walk around, enter buildings, take a drone tour.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background">
      <a className="text-foreground underline" href="/campus.html">
        Open MEC Campus 3D
      </a>
    </main>
  );
}
