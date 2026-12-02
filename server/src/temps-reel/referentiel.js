// Domaine "referentiel" : factions, races, classes et regles de creation.
//
// Contrairement au compendium (reserve au MJ), le referentiel est lisible par
// TOUS : un joueur en a besoin pour creer son personnage, et il ne contient
// aucun secret. Seul le MJ peut le recharger apres avoir modifie les fichiers.
import { EVENEMENTS } from "../../../shared/protocole.js";
import { resumerReferentiel, situerErreur } from "../donnees/referentiel.js";
import { fichiersImages, imagesAttendues } from "../images-attendues.js";
import { listerImages } from "../medias.js";

export function brancher(socket, ctx) {
  ctx.guichet(socket, EVENEMENTS.REFERENTIEL_LISTER, null, () => ctx.referentiel.lister());

  // Les portraits proposes a l'ecran de creation (le dossier est deja public).
  // Et les icones posees a la racine de icones/ (emblemes, peuples, classes) : l'ecran
  // de creation reconnait leurs noms, meme anglais (race_dwarf_male.jpg...).
  ctx.guichet(socket, EVENEMENTS.PORTRAITS_LISTER, null, () => ({
    fichiers: listerImages(ctx.config, "portraits"),
    icones: fichiersImages(ctx.config.dossiers.icones),
  }));

  // Outil du MJ "Images manquantes" : ce que la table cherche, et ce qui manque.
  ctx.guichet(socket, EVENEMENTS.IMAGES_ATTENDUES, null, () => {
    ctx.exigerMJ(socket, "lister les images");
    const fichiers = { icones: fichiersImages(ctx.config.dossiers.icones), portraits: fichiersImages(ctx.config.dossiers.portraits) };
    return { images: imagesAttendues(ctx.referentiel.lister(), fichiers) };
  });

  ctx.guichet(socket, EVENEMENTS.REFERENTIEL_RECHARGER, null, () => {
    ctx.exigerMJ(socket, "recharger le referentiel");
    const rapport = ctx.referentiel.charger();
    console.log(`[referentiel] Recharge : ${resumerReferentiel(rapport)}.`);
    for (const erreur of rapport.erreurs) console.log(`  !! ${situerErreur(erreur)} : ${erreur.message}`);
    // Tout le monde recoit la nouvelle version (un joueur peut etre en train
    // de creer son personnage a ce moment-la).
    ctx.io.emit(EVENEMENTS.REFERENTIEL_MAJ, { referentiel: ctx.referentiel.lister() });
    return { rapport };
  });
}
