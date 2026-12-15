import { useEffect, useState } from "react";
import { useCoachProfiles } from "./features/coach-profile/data/useCoachProfiles";
import { CoachProfilePage } from "./features/coach-profile/CoachProfilePage";
import { CoachMapPage } from "./features/coach-profile/CoachMapPage";
import { EventAllocationPage } from "./features/event-allocation/EventAllocationPage";
import type { CoachView } from "./features/coach-profile/components/RailNav";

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

function viewFromHash(): CoachView {
  const hash = window.location.hash.replace("#", "");
  if (hash === "map") return "map";
  // "#mission" is the old name for the admin surface; keep the old links working.
  if (hash === "events" || hash === "mission") return "events";
  return "profile";
}

export default function App() {
  const { status, coach, directory, role, source, generatedAt, error, ownId, selectCoach, updateCoach } =
    useCoachProfiles();
  const [view, setView] = useState<CoachView>(viewFromHash);

  useEffect(() => {
    const sync = () => setView(viewFromHash());
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const goTo = (next: CoachView) => {
    setView(next);
    window.location.hash = next === "profile" ? "profile" : next;
  };

  if (status === "loading") {
    return <p className="p-10 text-center text-sm text-ink-muted">Loading your coaCh profile…</p>;
  }
  if (status === "locked") {
    return <Locked message={error} />;
  }
  if (status === "error" || !coach) {
    return (
      <div className="screen">
        <main className="main">
          <section className="card" aria-label="Could not load">
            <div>
              <h1 className="card__title">COULD NOT LOAD YOUR PROFILE</h1>
              <p className="card__hint">{error}</p>
            </div>
            <p className="card__note">
              <button type="button" className="chip chip--button chip--on" onClick={() => window.location.reload()}>
                Try again
              </button>
            </p>
          </section>
        </main>
      </div>
    );
  }

  // Event allocation is the admin surface; a coaCh's own link has no way in.
  if (view === "events" && role === "admin") {
    return <EventAllocationPage view={view} onView={goTo} />;
  }

  if (view === "map") {
    return (
      <CoachMapPage
        coach={coach}
        directory={role === "admin" ? (directory ?? []) : null}
        ownId={ownId}
        source={source}
        generatedAt={generatedAt}
        view={view}
        onView={goTo}
        onSelectCoach={(id) => {
          selectCoach(id);
          goTo("profile");
        }}
      />
    );
  }

  return (
    <CoachProfilePage
      coach={coach}
      directory={role === "admin" ? (directory ?? []) : null}
      ownId={ownId}
      source={source}
      generatedAt={generatedAt}
      view={view}
      onView={goTo}
      onSelectCoach={selectCoach}
      onUpdateCoach={updateCoach}
    />
  );
}
