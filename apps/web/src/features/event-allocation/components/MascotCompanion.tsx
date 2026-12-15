import { useState } from "react";
import { activeMascot, type MascotMood, type SeasonMascot } from "../mascots";

interface MascotCompanionProps {
  mascot?: SeasonMascot;
  mood: MascotMood;
  message: string;
  variant?: "guide" | "celebrate";
  collapsible?: boolean;
}

/**
 * Renders the active seasonal MLH mascot on a high-contrast cream sticker
 * medallion so blue mascot artwork pops cleanly off dark navy surfaces.
 */
export function MascotCompanion({
  mascot = activeMascot(),
  mood,
  message,
  variant = "guide",
  collapsible = false,
}: MascotCompanionProps) {
  const [minimized, setMinimized] = useState(false);

  if (variant === "celebrate") {
    return (
      <div className="mascot-celebrate">
        <div className="mascot-sticker mascot-sticker--lg mascot-sticker--celebrate">
          <img className="mascot-sticker__img" src={mascot.imageSrc} alt={mascot.alt} />
        </div>
        <div className="mascot-bubble mascot-bubble--celebrate">
          <span className="mascot-bubble__tag">
            {mascot.name} · {mascot.season}
          </span>
          <p className="mascot-bubble__text">{message}</p>
        </div>
      </div>
    );
  }

  if (minimized) {
    return (
      <div className="mascot-mini">
        <button type="button" className="mascot-mini__btn" onClick={() => setMinimized(false)}>
          <span className="mascot-sticker mascot-sticker--xs" aria-hidden="true">
            <img className="mascot-sticker__img" src={mascot.imageSrc} alt="" />
          </span>
          <span>Show {mascot.name} guide</span>
        </button>
      </div>
    );
  }

  return (
    <aside className={`mascot-guide mascot-guide--${mood}`} aria-label={`${mascot.name} guide`}>
      <div className={`mascot-sticker mascot-sticker--${mood}`}>
        <img className="mascot-sticker__img" src={mascot.imageSrc} alt={mascot.alt} />
      </div>
      <div className="mascot-bubble">
        <div className="mascot-bubble__head">
          <span className="mascot-bubble__tag">
            {mascot.name} · {mascot.season}
          </span>
          {collapsible ? (
            <button
              type="button"
              className="mascot-bubble__hide"
              onClick={() => setMinimized(true)}
              aria-label={`Hide ${mascot.name} guide`}
            >
              Hide
            </button>
          ) : null}
        </div>
        <p className="mascot-bubble__text">{message}</p>
      </div>
    </aside>
  );
}
