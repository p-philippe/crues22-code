import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/crues/app-shell";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <AppShell />;
}
