import { useCoachProfiles } from "./features/coach-profile/data/useCoachProfiles";
import { CoachProfilePage } from "./features/coach-profile/CoachProfilePage";

export default function App() {
  const { status, snapshot, error, updateCoach } = useCoachProfiles();

  if (status === "loading") {
    return <p className="p-10 text-center text-sm text-ink-muted">Generating coaCh profiles…</p>;
  }
  if (status === "error" || !snapshot) {
    return <p className="p-10 text-center text-sm text-mlh-red">Could not load coaCh profiles: {error}</p>;
  }

  return (
    <CoachProfilePage
      coaches={snapshot.coaches}
      source={snapshot.source}
      generatedAt={snapshot.generatedAt}
      onUpdateCoach={updateCoach}
    />
  );
}
