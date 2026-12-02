// La liste des images que l'ecran de creation et la table cherchent, d'apres le
// referentiel : emblemes de faction, icones de peuple et de classe, portraits.
// Sert au script "npm run images" (fichier texte a imprimer) et a l'outil du MJ
// "Images manquantes". Fonction PURE : on lui donne les fichiers presents.
//
// Rappel : l'extension est libre (.png, .webp, .jpg, .gif, .svg) et les
// majuscules ne comptent pas.
import { existsSync, readdirSync } from "node:fs";
import { basename, extname, join } from "node:path";

const EXTENSIONS = [".png", ".webp", ".jpg", ".jpeg", ".gif", ".svg"];

/** Les noms (sans extension, en minuscules) des images d'un dossier et de ses sous-dossiers. */
export function nomsDesImages(dossier, profondeur = 4) {
  const noms = new Set();
  const parcourir = (chemin, niveau) => {
    let entrees = [];
    try {
      entrees = readdirSync(chemin, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entrees) {
      if (e.name.startsWith(".")) continue;
      if (e.isDirectory() && niveau < profondeur) parcourir(join(chemin, e.name), niveau + 1);
      else if (e.isFile() && EXTENSIONS.includes(extname(e.name).toLowerCase())) noms.add(basename(e.name, extname(e.name)).toLowerCase());
    }
  };
  if (dossier && existsSync(dossier)) parcourir(dossier, 0);
  return noms;
}

/** Les apparences d'un peuple : la sienne, puis celles de ses choix (elfe-de-sang, nain-sombrefer...). */
function apparences(race) {
  const liste = [{ id: race.id, nom: race.nom }];
  for (const option of race.options ?? []) {
    for (const choix of option.choix) {
      if (choix.apparence && !liste.some((a) => a.id === choix.apparence)) liste.push({ id: choix.apparence, nom: choix.nom });
    }
  }
  return liste;
}

/**
 * Les images attendues : [{ dossier, fichier, pour, obligatoire, present }].
 * "obligatoire" = faux pour une image facultative (icone d'une lignee : a
 * defaut, l'icone du peuple sert). "icones" et "portraits" : les noms presents.
 */
export function imagesAttendues(referentiel, { icones, portraits }) {
  const lignes = [];
  const icone = (nom, pour, obligatoire = true) =>
    lignes.push({ dossier: "icones", fichier: `${nom}.png`, pour, obligatoire, present: icones.has(nom.toLowerCase()) });

  for (const f of referentiel.factions) icone(f.embleme ?? `faction-${f.id}`, `Faction : ${f.nom}`);
  for (const r of referentiel.races) {
    icone(r.icone ?? `race-${r.id}`, `Peuple : ${r.nom}`);
    for (const a of apparences(r).slice(1)) icone(`race-${a.id}`, `${a.nom} (sinon l'icone du peuple)`, false);
  }
  for (const c of referentiel.classes) icone(c.icone ?? `classe-${c.id}`, `Classe : ${c.nom}`);
  for (const r of referentiel.races) {
    for (const a of apparences(r)) {
      // Portraits proposes a la creation : "<apparence>-1.png", "<apparence>-2.png"...
      const present = [...portraits].some((n) => n === a.id || n.startsWith(`${a.id}-`));
      lignes.push({ dossier: "portraits", fichier: `${a.id}-1.png, ${a.id}-2.png...`, pour: `Portraits : ${a.nom}`, obligatoire: a.id === r.id, present });
    }
  }
  return lignes;
}

/** Le texte a imprimer (fichier images-attendues.txt). */
export function texteImagesAttendues(lignes, quand = new Date()) {
  const manquantes = lignes.filter((l) => !l.present);
  const sortie = [
    "IMAGES ATTENDUES PAR LA TABLE (ecran de creation, cadres, fiches)",
    `Liste faite le ${quand.toLocaleDateString("fr-FR")} : ${lignes.length - manquantes.length} presente(s), ${manquantes.length} manquante(s).`,
    "",
    "Extension libre (.png, .webp, .jpg...), majuscules indifferentes. Taille conseillee :",
    "icones 64 x 64 pixels (carrees) ; portraits 512 x 512 pixels (carres, visage centre).",
    "Une image manquante est remplacee par une silhouette neutre (ou l'image de WoW",
    "si elle est dans le dossier interface).",
    "",
  ];
  for (const dossier of ["icones", "portraits"]) {
    sortie.push(`=== Dossier ${dossier}\\ ===`, "");
    for (const l of lignes.filter((x) => x.dossier === dossier)) {
      const etat = l.present ? "[ OK ]" : l.obligatoire ? "[ -- ]" : "[ facultatif ]";
      sortie.push(`  ${etat.padEnd(15)} ${l.fichier.padEnd(42)} ${l.pour}`);
    }
    sortie.push("");
  }
  return sortie.join("\n");
}
