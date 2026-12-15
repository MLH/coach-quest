import { useEffect, useState } from "react";
import type { CoachProfile, CoachProfileEdits } from "@coach-quest/shared";
import { isSenior } from "@coach-quest/shared";
import { CoachDirectory } from "./components/CoachDirectory";
import { TrainerCard } from "./components/TrainerCard";
import { ProfilePanel } from "./components/ProfilePanel";
import { AchievementShelf } from "./components/AchievementShelf";
import { EditableText } from "./components/EditableText";
import { SkillPicker } from "./components/SkillPicker";
import { StaffingHistory } from "./components/StaffingHistory";
import { OnboardingChecklist } from "./components/OnboardingChecklist";
import { AvailabilityList } from "./components/AvailabilityList";
import { formatDate, formatNumber, formatRelative } from "../../lib/format";

interface CoachProfilePageProps {
  coaches: CoachProfile[];
  source: "zoho" | "synthetic";
  generatedAt: string;
  onUpdateCoach: (coachId: string, patch: CoachProfileEdits) => void;
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-line/60 bg-mlh-navy/40 px-3 py-2">
      <p className="text-[10px] font-bold tracking-[0.12em] text-ink-faint uppercase">{label}</p>
      <p className="mt-0.5 text-lg font-bold text-ink">{value}</p>
      {hint ? <p className="text-[11px] text-ink-faint">{hint}</p> : null}
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] font-bold tracking-[0.12em] text-ink-faint uppercase">{label}</dt>
      <dd className="mt-0.5 truncate text-sm text-ink">{value || "—"}</dd>
    </div>
  );
}

/** Land on the richest profile: the one with the most staffing history to show. */
function defaultCoachId(coaches: CoachProfile[]): string {
  return (
    coaches.reduce<CoachProfile | null>(
      (best, coach) => (!best || coach.zoho.metrics.assignments > best.zoho.metrics.assignments ? coach : best),
      null,
    )?.id ?? ""
  );
}

export function CoachProfilePage({ coaches, source, generatedAt, onUpdateCoach }: CoachProfilePageProps) {
  const [selectedId, setSelectedId] = useState<string>(() => defaultCoachId(coaches));
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<CoachProfileEdits>({});

  useEffect(() => {
    setEditing(false);
    setDraft({});
  }, [selectedId]);

  const coach = coaches.find((candidate) => candidate.id === selectedId) ?? coaches[0];
  if (!coach) {
    return <p className="p-8 text-center text-ink-muted">No coaCh profiles were generated from Zoho.</p>;
  }

  const patch = (next: CoachProfileEdits) => setDraft((prev) => ({ ...prev, ...next }));
  const dirty = Object.keys(draft).length > 0;
  const save = () => {
    onUpdateCoach(coach.id, draft);
    setDraft({});
    setEditing(false);
  };
  const cancel = () => {
    setDraft({});
    setEditing(false);
  };

  const { zoho, app } = coach;
  const bio = draft.bio ?? app.bio;
  const skills = draft.skills ?? app.skills;
  const preferences = draft.eventPreferences ?? app.eventPreferences;
  const calendlyUrl = zoho.links.calendlySlug ? `https://calendly.com/${zoho.links.calendlySlug}` : "";

  return (
    <div className="mx-auto grid max-w-[1440px] gap-5 p-4 lg:grid-cols-[292px_minmax(0,1fr)] lg:p-6">
      <div className="lg:sticky lg:top-6 lg:h-[calc(100vh-3rem)]">
        <CoachDirectory
          coaches={coaches}
          selectedId={coach.id}
          onSelect={setSelectedId}
          source={source}
          generatedAt={generatedAt}
        />
      </div>

      <main className="min-w-0 space-y-5">
        <TrainerCard
          profile={coach}
          editing={editing}
          draft={draft}
          onDraftChange={patch}
          onToggleEdit={() => setEditing(true)}
          onSave={save}
          onCancel={cancel}
          dirty={dirty}
        />

        <div className="grid gap-5 xl:grid-cols-2">
          <div className="space-y-5">
            <ProfilePanel title="Trainer card bio" owner="app" description="Shown on your profile and in the coach directory.">
              <EditableText
                label="Bio"
                value={bio}
                editing={editing}
                multiline
                rows={4}
                placeholder="What do you like helping hackers build?"
                onChange={(value) => patch({ bio: value })}
              />
            </ProfilePanel>

            <ProfilePanel title="Skills" owner="app" description="Feeds the eligibility score when matching you to an event.">
              <SkillPicker selected={skills} editing={editing} onChange={(value) => patch({ skills: value })} />
            </ProfilePanel>

            <ProfilePanel title="League preferences" owner="app" description="Leagues you would rather staff.">
              {editing ? (
                <input
                  aria-label="League preferences"
                  value={preferences.join(", ")}
                  placeholder="e.g. NA, EMEA"
                  onChange={(event) =>
                    patch({
                      eventPreferences: event.target.value
                        .split(",")
                        .map((value) => value.trim())
                        .filter(Boolean),
                    })
                  }
                  className="focus-ring w-full rounded-lg border border-line bg-mlh-navy/60 px-2.5 py-1.5 text-sm text-ink outline-none placeholder:text-ink-faint"
                />
              ) : preferences.length === 0 ? (
                <p className="text-sm text-ink-faint italic">No preference set</p>
              ) : (
                <ul className="flex flex-wrap gap-1.5">
                  {preferences.map((preference) => (
                    <li
                      key={preference}
                      className="rounded-full border border-line bg-mlh-navy/50 px-2.5 py-1 text-xs font-semibold text-ink-muted"
                    >
                      {preference}
                    </li>
                  ))}
                </ul>
              )}
            </ProfilePanel>

            <ProfilePanel title="Badges" owner="app" description="Earned from Zoho assignment history.">
              <AchievementShelf achievements={app.achievements} />
            </ProfilePanel>

            <ProfilePanel title="Availability" owner="zoho" description="Weekends the coaCh opened in the monthly form.">
              <AvailabilityList windows={zoho.availability} />
            </ProfilePanel>

            <ProfilePanel title="Links" owner="zoho" description="Booking and call links come from Zoho.">
              <ul className="space-y-1.5 text-sm">
                {[
                  ["Calendly", calendlyUrl],
                  ["Pre-event call", zoho.links.preEventCallLink],
                  ["GitHub", zoho.links.githubUrl],
                  ["Twitter", zoho.links.twitterUrl],
                  ["Zoho record", zoho.links.editablePermalink],
                ].map(([label, href]) => (
                  <li key={label} className="flex justify-between gap-3 border-b border-line/40 pb-1 last:border-0 last:pb-0">
                    <span className="text-ink-faint">{label}</span>
                    {href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        className="focus-ring truncate font-semibold text-mlh-yellow hover:underline"
                      >
                        {href.replace(/^https?:\/\//, "")}
                      </a>
                    ) : (
                      <span className="text-ink-faint">—</span>
                    )}
                  </li>
                ))}
              </ul>
            </ProfilePanel>
          </div>

          <div className="space-y-5">
            <ProfilePanel title="Programme stats" owner="zoho" description="Computed by Zoho, not editable here.">
              <div className="grid grid-cols-2 gap-2">
                <Stat
                  label="Events staffed"
                  value={String(zoho.metrics.assignments)}
                  hint={isSenior(coach) ? "Senior coaCh" : "Building experience"}
                />
                <Stat label="Months in programme" value={formatNumber(zoho.metrics.monthsInProgram, 0)} />
                <Stat
                  label="Activity ratio"
                  value={formatNumber(zoho.metrics.activityRatio)}
                  hint={`Last year ${formatNumber(zoho.metrics.activityRatioLastYear)}`}
                />
                <Stat
                  label="Last assignment"
                  value={formatDate(zoho.metrics.lastAssignmentDate)}
                  hint={`${formatNumber(zoho.metrics.monthsSinceLastAssignment, 0)} months ago`}
                />
              </div>
            </ProfilePanel>

            <ProfilePanel title="Onboarding" owner="zoho" description="Tick the box in Zoho to update it here.">
              <OnboardingChecklist items={zoho.onboarding} />
            </ProfilePanel>

            <ProfilePanel title="Programme milestones" owner="zoho" description="From the Staff record in Zoho.">
              <dl className="grid grid-cols-2 gap-2 text-sm">
                {[
                  ["Debut event", zoho.milestones.debutEvent],
                  ["First solo", zoho.milestones.firstSoloEvent],
                  ["Paired event", zoho.milestones.pairedEvent],
                  ["Cohort", zoho.milestones.cohortEvent],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-line/60 bg-mlh-navy/40 px-3 py-2">
                    <dt className="text-[10px] font-bold tracking-[0.12em] text-ink-faint uppercase">{label}</dt>
                    <dd className={`mt-0.5 text-sm ${value ? "text-ink" : "text-ink-faint"}`}>{value || "—"}</dd>
                  </div>
                ))}
              </dl>
            </ProfilePanel>

            <ProfilePanel title="Contact & travel" owner="zoho" description="Private to staff and admins.">
              <dl className="grid grid-cols-2 gap-3">
                <Detail label="Email" value={zoho.contact.email} />
                <Detail label="Phone" value={zoho.contact.phone} />
                <Detail label="Home airport" value={zoho.travel.preferredAirport} />
                <Detail label="Travel from" value={zoho.travel.startingLocation} />
                <Detail label="Passport expires" value={formatDate(zoho.travel.passportExpiresAt)} />
                <Detail label="Dietary" value={zoho.travel.dietaryRestrictions} />
              </dl>
            </ProfilePanel>

          </div>
        </div>

        <ProfilePanel
          title="Event staffing history"
          owner="zoho"
          description={`Every assignment recorded in Zoho · synced ${formatRelative(zoho.syncedAt)}`}
        >
          <StaffingHistory records={zoho.staffingHistory} />
        </ProfilePanel>
      </main>
    </div>
  );
}
