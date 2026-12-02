// "npm run images" : la liste des images que la table cherche (emblemes,
// icones de peuple et de classe, portraits), d'apres TON referentiel, avec
// celles qui sont deja la et celles qui manquent. Le serveur n'a pas besoin
// d'etre lance. Ecrit aussi images-attendues.txt dans ton dossier de donnees.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { chargerConfig } from "../server/src/config.js";
import { creerReferentiel } from "../server/src/donnees/referentiel.js";
import { fichiersImages, imagesAttendues, texteImagesAttendues } from "../server/src/images-attendues.js";

const config = chargerConfig();
if (config.problemes.length) {
  for (const probleme of config.problemes) console.log(`  !! ${probleme}`);
  process.exit(1);
}
const referentiel = creerReferentiel(config.dossiers.referentiel);
referentiel.charger();
const lignes = imagesAttendues(referentiel.lister(), {
  icones: fichiersImages(config.dossiers.icones),
  portraits: fichiersImages(config.dossiers.portraits),
});
const texte = texteImagesAttendues(lignes);
const fichier = join(config.racineAssets, "images-attendues.txt");
writeFileSync(fichier, texte.replace(/\n/g, "\r\n")); // lisible au Bloc-notes
console.log("");
console.log(texte);
console.log(`  Liste enregistree : ${fichier}`);
console.log("");
