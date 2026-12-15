import { useCoachProfiles } from "./features/coach-profile/data/useCoachProfiles";
import { CoachProfilePage } from "./features/coach-profile/CoachProfilePage";

function Locked({ message }: { message?: string | null }) {
  return (
    <div className="screen">
      <main className="main">
        <section className="card" aria-label="Sign in">
          <div>
            <h1 className="card__title">YOUR COACH PROFILE</h1>
            <p className="card__hint">
              {message ??
                "Open the personal link MLH sent you. It unlocks your profile and nothing else — there is no shared list to browse."}
            </p>
          </div>
          <p className="card__note">
            Locked out? Ask MLH for a new link; the old one can be withdrawn at any time.
          </p>
        </section>
      </main>
    </div>
  );
}

export default function App() {
  const { status, snapshot, error, gated, updateCoach } = useCoachProfiles();

  if (status === "loading") {
    return <p className="p-10 text-center text-sm text-ink-muted">Loading your coaCh profile…</p>;
  }
  if (status === "locked") {
    return <Locked message={error} />;
  }
  if (status === "error" || !snapshot) {
    return <p className="p-10 text-center text-sm text-mlh-red">Could not load your coaCh profile: {error}</p>;
  }

  return (
    <CoachProfilePage
      coaches={snapshot.coaches}
      source={snapshot.source}
      generatedAt={snapshot.generatedAt}
      gated={gated}
      onUpdateCoach={updateCoach}
    />
  );
}
