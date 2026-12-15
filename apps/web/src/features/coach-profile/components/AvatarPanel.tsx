import { useRef, useState } from "react";
import type { CoachProfile } from "@coach-quest/shared";
import { coachLevel } from "@coach-quest/shared";
import { imageFileError, photoToDataUrl } from "../../../lib/image";

interface AvatarPanelProps {
  profile: CoachProfile;
  onPhoto: (dataUrl: string | null) => void;
}

/**
 * Card art, in order of authority: the MLH cartoon, the coaCh's own uploaded
 * photo, the portrait they chose elsewhere (Slack, then Gravatar), the reference
 * photo Zoho holds, then initials. The coaCh can only replace the middle rungs —
 * the cartoon is Zoho's.
 */
export function AvatarPanel({ profile, onPhoto }: AvatarPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { cartoon, portrait, reference } = profile.zoho.art;
  const photo = profile.app.photo;
  const base = import.meta.env.BASE_URL;
  const src = cartoon
    ? `${base}${cartoon}`
    : photo ?? (portrait ? `${base}${portrait}` : reference ? `${base}${reference}` : "");
  const source = cartoon
    ? "cartoon"
    : photo
      ? "photo"
      : portrait
        ? "portrait"
        : reference
          ? "reference"
          : "initials";

  const pick = async (file: File | undefined) => {
    if (!file) return;
    const invalid = imageFileError(file);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onPhoto(await photoToDataUrl(file));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read that image.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div>
      <div className={`avatar-panel${source === "initials" ? "" : " avatar-panel--art"}`}>
        <div>
          {source === "initials" ? (
            <p className="avatar-panel__initials" aria-hidden>
              {profile.zoho.displayName
                .split(/\s+/)
                .slice(0, 2)
                .map((part) => part[0]?.toUpperCase() ?? "")
                .join("")}
            </p>
          ) : (
            <img
              className="avatar-panel__photo"
              src={src}
              alt={source === "cartoon" ? `${profile.zoho.displayName} cartoon` : `${profile.zoho.displayName}`}
              loading="lazy"
              decoding="async"
            />
          )}
          {source !== "cartoon" ? (
            <div className="avatar-panel__controls">
              <button
                type="button"
                className="chip chip--button chip--on"
                onClick={() => inputRef.current?.click()}
                disabled={busy}
              >
                {busy ? "Resizing…" : source === "initials" && !reference ? "Add photo" : "Change photo"}
              </button>
              {photo ? (
                <button type="button" className="chip chip--button" onClick={() => onPhoto(null)}>
                  Remove
                </button>
              ) : null}
            </div>
          ) : null}
          <p className="avatar-panel__class">Lv {coachLevel(profile.app.experience)}</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="sr-only"
          aria-label="Upload a profile photo"
          onChange={(event) => void pick(event.target.files?.[0])}
        />
      </div>
      {error ? <p className="avatar-panel__error">{error}</p> : null}
    </div>
  );
}
