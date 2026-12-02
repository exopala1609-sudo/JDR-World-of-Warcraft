// Reconnaitre les images du MJ quel que soit leur nom (etape 5, souplesse des noms).
import assert from "node:assert/strict";
import { test } from "node:test";
import { iconeDeRace, imagesPour, nomsDeClasse, normaliserNom, portraitsDeRace } from "../../shared/noms-images.js";

const nain = { id: "nain", nom: "Nain" };
const elfe = { id: "elfe", nom: "Elfe" };
const icones = [
  "race_dwarf_male.jpg", "race_dwarf_female.jpg", "race_darkirondwarf_female.jpg", "race_bloodelf_male.jpg",
  "Race-Reprouve.PNG", "classe-chaman.jpg", "ClassIcon_Rogue.png", "faction-alliance.jpg", "inv_sword_04.jpg",
];

test("normaliser un nom : majuscules, accents, separateurs et extension ignores", () => {
  assert.equal(normaliserNom("Race_BloodElf-Femme.PNG"), "race-bloodelf-femme");
  assert.equal(normaliserNom("Réprouvé 1.webp"), "reprouve-1");
});

test("icone de peuple : noms anglais de WoW ou francais, avec le bon sexe d'abord", () => {
  assert.equal(iconeDeRace(icones, "nain", nain, "feminin"), "race_dwarf_female.jpg");
  assert.equal(iconeDeRace(icones, "nain", nain, "masculin"), "race_dwarf_male.jpg");
  // La lignee d'abord, a sexe egal.
  assert.equal(iconeDeRace(icones, "nain-sombrefer", nain, "feminin"), "race_darkirondwarf_female.jpg");
  // Le bon sexe avant la lignee : pas de Sombrefer masculin, on prend le nain masculin.
  assert.equal(iconeDeRace(icones, "nain-sombrefer", nain, "masculin"), "race_dwarf_male.jpg");
  // Elfe de sang feminin absent : l'homme plutot que rien.
  assert.equal(iconeDeRace(icones, "elfe-de-sang", elfe, "feminin"), "race_bloodelf_male.jpg");
  assert.equal(iconeDeRace(icones, "mort-vivant", { id: "mort-vivant", nom: "Réprouvé" }), "Race-Reprouve.PNG"); // nom affiche
  assert.equal(iconeDeRace(icones, "orc", { id: "orc", nom: "Orc" }), null);
});

test("icone de classe : identifiant, nom affiche ou nom anglais", () => {
  assert.deepEqual(imagesPour(icones, nomsDeClasse({ id: "chaman", nom: "Chaman" })), ["classe-chaman.jpg"]);
  assert.deepEqual(imagesPour(icones, nomsDeClasse({ id: "roublard", nom: "Voleur" })), ["ClassIcon_Rogue.png"]);
});

test("portraits : du bon sexe ou sans sexe, jamais ceux d'une autre lignee", () => {
  const portraits = ["nain-1.png", "nain-femme-2.png", "Dwarf_Male_3.jpg", "nain-sombrefer-1.png", "elfe-de-sang-femme.png", "bloodelf_male.png"];
  assert.deepEqual(portraitsDeRace(portraits, "nain", nain, "feminin"), ["nain-femme-2.png", "nain-1.png"]);
  assert.deepEqual(portraitsDeRace(portraits, "nain", nain, "masculin"), ["Dwarf_Male_3.jpg", "nain-1.png"]);
  assert.deepEqual(portraitsDeRace(portraits, "nain-sombrefer", nain, "masculin"), ["nain-sombrefer-1.png"]);
  assert.deepEqual(portraitsDeRace(portraits, "elfe-de-sang", elfe, "feminin"), ["elfe-de-sang-femme.png"]);
});

test("l'ordre des mots ne compte pas ; Kultirassiens et Sancteforge reconnus", () => {
  const draenei = { id: "draenei", nom: "Draeneï" };
  const humain = { id: "humain", nom: "Humain" };
  assert.equal(iconeDeRace(["Draenei_Lightforged_Female.jpg"], "draenei-sancteforge", draenei, "feminin"), "Draenei_Lightforged_Female.jpg");
  assert.equal(iconeDeRace(["race_lightforgeddraenei_male.jpg"], "draenei-sancteforge", draenei, "masculin"), "race_lightforgeddraenei_male.jpg");
  assert.equal(iconeDeRace(["race_kultiran_female.jpg", "race_human_female.jpg"], "humain-kul-tiras", humain, "feminin"), "race_kultiran_female.jpg");
  assert.equal(iconeDeRace(["race_human_female.jpg"], "humain-kul-tiras", humain, "feminin"), "race_human_female.jpg"); // sinon l'humain
});
