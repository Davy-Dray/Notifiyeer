import { type HealthResponse, HealthResponseSchema } from "@notifyeer/shared";
import { useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";

function StatusPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadHealth() {
      try {
        const res = await fetch("/health");
        const data: unknown = await res.json();
        const parsed = HealthResponseSchema.safeParse(data);
        if (!active) return;
        if (parsed.success) {
          setHealth(parsed.data);
          setError(null);
        } else {
          setError("Unexpected health payload from API");
        }
      } catch {
        if (active) setError("Unable to reach Notifyeer API");
      }
    }

    void loadHealth();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main
      style={{
        fontFamily: "system-ui, sans-serif",
        maxWidth: 640,
        margin: "3rem auto",
        padding: "0 1.25rem",
      }}
    >
      <h1>Notifyeer</h1>
      <p>Scaffolded companion web app connected to the Express API through Vite dev proxy.</p>
      <section
        style={{
          border: "1px solid #d4d4d8",
          borderRadius: 8,
          padding: "1rem",
          marginTop: "1.5rem",
        }}
      >
        <h2 style={{ marginTop: 0 }}>Stack readiness</h2>
        {error && <p style={{ color: "#b91c1c" }}>{error}</p>}
        {!error && !health && <p>Checking API, PostgreSQL, and RabbitMQ...</p>}
        {health && (
          <ul>
            <li>
              API status: <strong>{health.status}</strong>
            </li>
            <li>
              PostgreSQL: <strong>{health.dependencies.postgres}</strong>
            </li>
            <li>
              RabbitMQ: <strong>{health.dependencies.rabbitmq}</strong>
            </li>
          </ul>
        )}
      </section>
    </main>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<StatusPage />} />
      </Routes>
    </BrowserRouter>
  );
}
