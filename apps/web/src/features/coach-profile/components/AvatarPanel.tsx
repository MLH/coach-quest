import { useRef, useState } from "react";
import type { CoachProfile } from "@coach-quest/shared";
import { coachLevel } from "@coach-quest/shared";
import { imageFileError, photoToDataUrl } from "../../../lib/image";

interface AvatarPanelProps {
  profile: CoachProfile;
  onPhoto: (dataUrl: string | null) => void;
}

/** Shown until the coaCh uploads a photo of their own; bundled, so it never 404s. */
const FALLBACK_PHOTO = "coach-art/fallback-photo.svg";

/**
 * Card art, in order of authority: the MLH cartoon, then the coaCh's own
 * uploaded photo, then a generic placeholder. The coaCh can only replace the
 * middle rung — the cartoon is Zoho's, and the placeholder is not a likeness of
 * anyone, so it never stands in as one.
 */
export function AvatarPanel({ profile, onPhoto }: AvatarPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { cartoon } = profile.zoho.art;
  const photo = profile.app.photo;
  const base = import.meta.env.BASE_URL;
  /** Session profiles carry an API URL for their art; only the review build uses files. */
  const art = (path: string) => (/^(?:https?:)?\//.test(path) ? path : `${base}${path}`);
  const src = cartoon ? art(cartoon) : photo ?? art(FALLBACK_PHOTO);
  const source = cartoon ? "cartoon" : photo ? "photo" : "fallback";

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
      <div className="avatar-panel">
        <div>
          <img
            className="avatar-panel__photo"
            src={src}
            alt={source === "cartoon" ? `${profile.zoho.displayName} cartoon` : source === "fallback" ? "Placeholder portrait" : profile.zoho.displayName}
            loading="lazy"
            decoding="async"
          />
          {source !== "cartoon" ? (
            <div className="avatar-panel__controls">
              <button
                type="button"
                className="chip chip--button chip--on"
                onClick={() => inputRef.current?.click()}
                disabled={busy}
              >
                {busy ? "Resizing…" : source === "fallback" ? "Add photo" : "Change photo"}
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
