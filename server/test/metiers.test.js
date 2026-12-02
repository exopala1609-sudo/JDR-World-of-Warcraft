// Metiers (etape 4, chapitre 3 du livre).
import assert from "node:assert/strict";
import { test } from "node:test";
import { rangMetier, verifierMetiers } from "../../shared/creation.js";
import { fabriquerPersonnageGuide } from "../src/modeles/personnage.js";
import { jetRecolte } from "../src/regles/resolution.js";
import { referentielExemple } from "./aides.js";

const referentiel = referentielExemple();
const tout = referentiel.lister();
const regles = referentiel.reglesCreation();

test("rang d'un metier : il suit le bonus de maitrise (Apprenti +2 ... Maitre +6)", () => {
  const nom = (niveau) => rangMetier(niveau, regles.rangsMetier).nom;
  assert.deepEqual([1, 4, 5, 9, 13, 17, 20].map(nom), ["Apprenti", "Apprenti", "Compagnon", "Expert", "Artisan", "Maître", "Maître"]);
});

test("comme dans WoW : 2 metiers principaux au plus, les secondaires sont libres", () => {
  assert.equal(verifierMetiers(["herboristerie", "alchimie", "cuisine", "peche", "archeologie"], tout.metiers, 2), null);
  assert.match(verifierMetiers(["herboristerie", "alchimie", "forge"], tout.metiers, 2), /2 metiers principaux au plus/);
  assert.match(verifierMetiers(["forge", "forge"], tout.metiers, 2), /deux fois/);
  assert.match(verifierMetiers(["peinture"], tout.metiers, 2), /inconnu/);
  assert.equal(verifierMetiers([], tout.metiers, 2), null); // facultatif
});

test("creation : les metiers choisis sont notes sur la fiche, sans recette speciale", () => {
  const choix = {
    nom: "Garrosh", faction: "horde", race: "orc", classe: "guerrier", specialisation: "armes", historique: "soldat",
    repartition: { force: 2, constitution: 1 }, langues: ["orc", "gobelin", "zandali"], methode: "tableau-standard",
    caracteristiques: { force: 15, dexterite: 12, constitution: 14, intelligence: 8, sagesse: 13, charisme: 10 },
  };
  const contexte = { idTable: "t-0123456789", proprietaire: "Hadrien", referentiel };
  const p = fabriquerPersonnageGuide({ ...choix, metiers: ["minage", "forge", "cuisine"] }, contexte);
  assert.deepEqual(p.metiers, [{ metier: "minage", recettes: [] }, { metier: "forge", recettes: [] }, { metier: "cuisine", recettes: [] }]);
  assert.equal(p.choixMetiers, false);
  assert.throws(() => fabriquerPersonnageGuide({ ...choix, metiers: ["minage", "forge", "couture"] }, contexte), /principaux au plus/);
  assert.deepEqual(fabriquerPersonnageGuide(choix, contexte).metiers, []);
});

test("jet de recolte : Sagesse (Survie) + bonus de maitrise ; Archeologie : Intelligence (Histoire)", () => {
  const fiche = { niveau: 5, caracteristiques: { force: 10, dexterite: 10, constitution: 10, intelligence: 14, sagesse: 16, charisme: 10 } };
  const de12 = () => ({ total: 12, termes: [{ jets: [12], gardes: [0] }] });
  const herbes = jetRecolte(fiche, referentiel.obtenirMetier("herboristerie"), "normal", de12);
  assert.deepEqual(herbes.lignes[0].modificateurs.map((m) => m.valeur), [3, 3]); // SAG +3, Compagnon +3
  assert.equal(herbes.lignes[0].total, 18);
  const fouille = jetRecolte(fiche, referentiel.obtenirMetier("archeologie"), "normal", de12);
  assert.equal(fouille.lignes[0].modificateurs[0].nom, "Intelligence");
});
