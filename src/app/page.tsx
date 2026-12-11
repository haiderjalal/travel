import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Discover Pakistan",
  description:
    "SafarNama helps you discover Pakistan, plan safer journeys and share your travel journal.",
};

export default function HomePage(): React.JSX.Element {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-4 px-6 py-16">
      <h1 className="text-4xl font-semibold tracking-tight">SafarNama</h1>
      <p className="text-lg text-neutral-700">
        Foundation build in progress. Destinations, weather, routing and the
        travel journal arrive in later milestones.
      </p>
    </main>
  );
}
