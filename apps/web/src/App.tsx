import { mockCoaches, mockEvents } from "@coach-quest/shared";

// Placeholder: Coach Profile and World Map components go here.
export default function App() {
  return (
    <main style={{ padding: 24 }}>
      <h1 style={{ color: "var(--mlh-yellow)" }}>Coach Quest</h1>
      <p>
        {mockCoaches.length} coaches · {mockEvents.length} events (mock data)
      </p>
    </main>
  );
}
