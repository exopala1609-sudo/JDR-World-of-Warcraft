import type { SyntheticEvent } from "react";

/**
 * Les illustrations du site de WoW montrent l'homme a GAUCHE et la femme a
 * DROITE, sur une image large. Au chargement, une image nettement plus large que
 * haute est marquee "double" (data-double) ; la classe donnee par sexePortrait()
 * choisit ensuite la moitie a montrer (voir theme.css). La classe suit le sexe a
 * chaque affichage : changer de sexe a l'ecran de creation bascule l'image.
 */
export function cadrerPortrait(e: SyntheticEvent<HTMLImageElement>) {
  const img = e.currentTarget;
  if (img.naturalWidth >= img.naturalHeight * 1.4) img.dataset.double = "1";
  else delete img.dataset.double;
}

/** La classe a poser sur l'image : la moitie gauche (homme) ou droite (femme). */
export const sexePortrait = (sexe: string | null | undefined) => (sexe === "feminin" ? "portrait-cote-droit" : "portrait-cote-gauche");
