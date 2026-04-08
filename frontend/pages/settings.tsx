import { AppShell } from "../components/AppShell";
import { SubscriptionPlaceholderForm } from "../components/SubscriptionPlaceholderForm";


export default function SettingsPage() {
  return (
    <AppShell
      description="This settings surface is focused on placeholder billing state until Clerk-authenticated API wiring arrives in the frontend."
      eyebrow="Settings"
      title="Subscription access is controlled here."
    >
      <SubscriptionPlaceholderForm />
    </AppShell>
  );
}
