import type { CSSProperties } from "react";

/**
 * L'image par defaut quand un fichier manque (a la place des initiales) :
 * une silhouette neutre (peuples, portraits) ou un blason (classes, factions),
 * dessinee pour le projet et teintee par CSS (couleur de la classe...).
 */
export function ImageDefaut({ genre, classe = "", couleur }: { genre: "silhouette" | "blason"; classe?: string; couleur?: string }) {
  return (
    <span
      className={`image-defaut image-defaut--${genre} ${classe}`}
      style={couleur ? ({ "--teinte": couleur } as CSSProperties) : undefined}
      aria-hidden="true"
    />
  );
}
