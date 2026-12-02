// La liste des images attendues (etape 5).
import assert from "node:assert/strict";
import { test } from "node:test";
import { imagesAttendues, texteImagesAttendues } from "../src/images-attendues.js";
import { referentielExemple } from "./aides.js";

const ref = referentielExemple().lister();

test("images attendues : emblemes, icones de peuple et de classe, portraits par apparence", () => {
  const lignes = imagesAttendues(ref, { icones: ["race-orc.png", "ClassIcon_Warrior.jpg"], portraits: ["orc-1.png", "humain.jpg"] });
  const ligne = (fichier) => lignes.find((l) => l.fichier === fichier);
  assert.equal(ligne("faction-horde.png").present, false);
  assert.equal(ligne("race-orc.png").present, true);
  assert.equal(ligne("classe-guerrier.png").present, true);
  assert.equal(ligne("classe-magicien.png").present, false);
  // Les lignees avec leur propre apparence : icone facultative, portraits a part.
  assert.equal(ligne("race-haut-elfe.png").obligatoire, false);
  assert.equal(ligne("orc-1.png, orc-2.png...").present, true);
  assert.equal(ligne("humain-1.png, humain-2.png...").present, true); // "humain.png" compte aussi
  assert.equal(ligne("nain-1.png, nain-2.png...").present, false);
});

test("images attendues : le texte a imprimer distingue presentes, manquantes et facultatives", () => {
  const texte = texteImagesAttendues(imagesAttendues(ref, { icones: ["race_orc_male.jpg"], portraits: [] }));
  assert.match(texte, /\[ OK \]\s+race-orc\.png.*trouve : race_orc_male\.jpg/);
  assert.match(texte, /\[ -- \]\s+race-nain\.png/);
  assert.match(texte, /\[ facultatif \]\s+race-haut-elfe\.png/);
  assert.match(texte, /=== Dossier portraits/);
});
