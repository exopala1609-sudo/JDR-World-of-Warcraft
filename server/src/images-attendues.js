// La liste des images que l'ecran de creation et la table cherchent, d'apres le
// referentiel : emblemes de faction, icones de peuple et de classe, portraits.
// Sert au script "npm run images" (fichier texte a imprimer) et a l'outil du MJ
// "Images manquantes". Fonction PURE : on lui donne les fichiers presents.
//
// Rappel : l'extension est libre (.png, .webp, .jpg, .gif, .svg) et les
// majuscules ne comptent pas.
import { readdirSync } from "node:fs";
import { extname } from "node:path";
import { imagesPour, nomsDeClasse, nomsDeRace, portraitsDeRace } from "../../shared/noms-images.js";

const EXTENSIONS = [".png", ".webp", ".jpg", ".jpeg", ".gif", ".svg"];

/** Les images posees directement dans un dossier (noms complets, ex. "race_dwarf_male.jpg"). */
export function fichiersImages(dossier) {
  try {
    return readdirSync(dossier, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith(".") && EXTENSIONS.includes(extname(e.name).toLowerCase()))
      .map((e) => e.name);
  } catch {
    return [];
  }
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
 * Les images attendues : [{ dossier, fichier, pour, obligatoire, present, trouve }].
 * "icones" et "portraits" : les noms des fichiers presents. Un fichier est
 * reconnu par les mots de son nom (francais ou anglais, sexe compris) : voir
 * shared/noms-images.js. "trouve" = le fichier reconnu.
 */
export function imagesAttendues(referentiel, { icones, portraits }) {
  const lignes = [];
  const ligne = (dossier, fichier, pour, trouve, obligatoire = true) =>
    lignes.push({ dossier, fichier, pour, obligatoire, present: Boolean(trouve), trouve: trouve ?? null });

  for (const f of referentiel.factions) {
    const nom = f.embleme ?? `faction-${f.id}`;
    ligne("icones", `${nom}.png`, `Faction : ${f.nom}`, imagesPour(icones, [nom, f.id, f.nom])[0]);
  }
  for (const r of referentiel.races) {
    ligne("icones", `${r.icone ?? `race-${r.id}`}.png`, `Peuple : ${r.nom}`, imagesPour(icones, [r.icone, ...nomsDeRace(r.id, r)])[0]);
    for (const a of apparences(r).slice(1)) {
      ligne("icones", `race-${a.id}.png`, `${a.nom} (sinon l'icone du peuple)`, imagesPour(icones, nomsDeRace(a.id, null))[0], false);
    }
  }
  for (const c of referentiel.classes) {
    ligne("icones", `${c.icone ?? `classe-${c.id}`}.png`, `Classe : ${c.nom}`, imagesPour(icones, [c.icone, ...nomsDeClasse(c)])[0]);
  }
  for (const r of referentiel.races) {
    for (const a of apparences(r)) {
      // Portraits proposes a la creation : "<apparence>-1.png", "<apparence>-femme-2.png"...
      ligne("portraits", `${a.id}-1.png, ${a.id}-2.png...`, `Portraits : ${a.nom}`, portraitsDeRace(portraits, a.id, r)[0], a.id === r.id);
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
    "Le nom propose n'est qu'un exemple : la table reconnait aussi les noms anglais de WoW",
    "et le sexe (race_dwarf_female.jpg, Nain-Femme.png, ClassIcon_Rogue.png...).",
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
      sortie.push(`  ${etat.padEnd(15)} ${l.fichier.padEnd(42)} ${l.pour}${l.trouve ? `  (trouve : ${l.trouve})` : ""}`);
    }
    sortie.push("");
  }
  return sortie.join("\n");
}
