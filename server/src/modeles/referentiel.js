// Forme des fichiers du REFERENTIEL (dossier referentiel/ de ton cloud).
//
// Le referentiel, ce sont les regles de creation de personnage ecrites en
// donnees plutot qu'en code : factions, races, classes, ressources (Mana,
// Rage...) et methode de caracteristiques. Quand le livre officiel sortira,
// il suffira de modifier ces fichiers : le code ne connait AUCUNE race ni
// AUCUNE classe par son nom.
//
// Un fichier du referentiel peut contenir une ou plusieurs de ces sections :
//   { "factions": [...], "races": [...], "classes": [...], "historiques": [...],
//     "dons": [...], "ressources": [...], "creation": { ... } }
//
// Le livre D&D World of Warcraft suit les regles de D&D 2024 : les BONUS de
// caracteristiques viennent de l'HISTORIQUE (pas de la race), et chaque race
// (ou "peuple") peut demander des CHOIX a la creation (lignee, clan, weyrn,
// taille...) : ce sont ses "options".
// Les liens entre sections (la faction d'une race, les ressources d'une
// classe...) sont verifies a la fin du chargement, dans donnees/referentiel.js.
import { CARACTERISTIQUES } from "../../../shared/dnd5e.js";
import { MODES_REPOS, TYPES_RESSOURCE } from "../../../shared/ressources.js";
import { z } from "./zod.js";

const entier = (min, max) => z.int().min(min).max(max);
const texte = (max) => z.string().trim().max(max).default("");

export const schemaIdReferentiel = z
  .string()
  .regex(/^[a-z0-9-]{1,40}$/, "Identifiant : minuscules, chiffres et tirets uniquement (ex. elfe-de-sang).");

const schemaNom = z.string().trim().min(1, "Le nom ne peut pas etre vide.").max(60);

// Une icone = un nom de fichier (sans extension) du dossier icones/.
const schemaIcone = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/, "Nom d'icone : lettres, chiffres, - et _ (sans extension).");

const schemaCouleur = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Couleur au format #RRVVBB (ex. #c69b6d).");

const schemaCaracteristique = z.enum(
  CARACTERISTIQUES,
  "Caracteristique : force, dexterite, constitution, intelligence, sagesse ou charisme.",
);

const schemaRegleRepos = z.union(
  [z.enum(MODES_REPOS), z.strictObject({ ajouter: entier(1, 999) })],
  'Regle de repos : "aucun", "remplir", "vider", "moitie" ou { "ajouter": 2 }.',
);

// --- Factions ------------------------------------------------------------------

export const SchemaFaction = z.strictObject({
  id: schemaIdReferentiel,
  nom: schemaNom,
  description: texte(2000),
  embleme: schemaIcone.optional(), // par defaut : "faction-<id>"
  couleur: schemaCouleur.default("#ffd100"),
});

// --- Ressources (modeles de jauges et de compteurs) ------------------------------

export const SchemaModeleRessource = z.strictObject({
  id: schemaIdReferentiel,
  nom: schemaNom,
  type: z.enum(TYPES_RESSOURCE, 'Type : "jauge" (barre) ou "compteur" (petites cases).'),
  max: entier(0, 999),
  depart: z.enum(["plein", "vide"], 'Depart : "plein" ou "vide".').default("plein"),
  reposCourt: schemaRegleRepos,
  reposLong: schemaRegleRepos,
  couleur: schemaCouleur.optional(),
  description: texte(1000),
});

// --- Races (peuples) ---------------------------------------------------------------

export const TAILLES = /** @type {const} */ (["petite", "moyenne", "grande"]);
const schemaTaille = z.enum(TAILLES, 'Taille : "petite", "moyenne" ou "grande".');

const schemaTrait = z.strictObject({ nom: schemaNom, description: texte(3000) });

// Renommee de depart aupres d'une faction de renommee (section "renommees",
// chapitre 4 du livre) : ex. { "faction": "forgefer", "valeur": 3 }.
const schemaRenommee = z.strictObject({ faction: schemaIdReferentiel, valeur: entier(-50, 100).default(3) });

// Un choix possible d'une option : une lignee, un clan, un weyrn...
const schemaChoixOption = z.strictObject({
  id: schemaIdReferentiel,
  nom: schemaNom,
  description: texte(3000),
  // (facultatif) Factions ou ce choix est possible (ex. Tushui : alliance).
  // Absent : toutes les factions de la race.
  factions: z.array(schemaIdReferentiel).min(1).optional(),
  // (facultatif) Traits ajoutes par ce choix (ex. la lignee des elfes de sang).
  traits: z.array(schemaTrait).max(10).default([]),
  // (facultatif) Taille imposee par ce choix (ex. Reprouve "petite").
  taille: schemaTaille.optional(),
  // (facultatif) Type de creature impose par ce choix (ex. Mecagnome : Artificiel).
  typeCreature: schemaNom.optional(),
  // (facultatif) Images a utiliser (portraits, icones) : l'id d'une "apparence",
  // ex. "elfe-de-sang" pour un Elfe de la lignee des elfes de sang.
  apparence: schemaIdReferentiel.optional(),
  // (facultatif) Renommee de depart ; null = aucune (remplace celle de la race).
  renommee: schemaRenommee.nullable().optional(),
});

// Une question posee a la creation (ex. "Lignee", "Weyrn", "Taille").
const schemaOption = z.strictObject({
  id: schemaIdReferentiel,
  nom: schemaNom,
  description: texte(1000),
  choix: z
    .array(schemaChoixOption)
    .min(1)
    .max(20)
    .refine((choix) => new Set(choix.map((c) => c.id)).size === choix.length, "Deux choix portent le meme id."),
});

const schemaBonusFixes = z
  .partialRecord(schemaCaracteristique, entier(-5, 5))
  .default({});

// Bonus que le JOUEUR repartit lui-meme (regles 2024) : ex. { "bonus": [2, 1] }
// = +2 a une caracteristique et +1 a une autre, au choix, parmi "parmi".
const schemaBonusAuChoix = z
  .strictObject({
    bonus: z.array(entier(1, 5)).min(1).max(6),
    parmi: z.union([z.literal("toutes"), z.array(schemaCaracteristique).min(1)]).default("toutes"),
  })
  .refine(
    ({ bonus, parmi }) => parmi === "toutes" || bonus.length <= parmi.length,
    "Chaque bonus va sur une caracteristique differente : la liste \"parmi\" est trop courte.",
  );

export const SchemaRace = z.strictObject({
  id: schemaIdReferentiel,
  nom: schemaNom,
  factions: z.array(schemaIdReferentiel).min(1, "Indique au moins une faction."),
  description: texte(4000),
  icone: schemaIcone.optional(), // par defaut : "race-<id>"
  taille: schemaTaille.default("moyenne"),
  // (facultatif) Type de creature (D&D 2024) : Humanoide, Dragon, Mort-vivant...
  typeCreature: schemaNom.default("Humanoide"),
  vitesse: z
    .number()
    .min(1.5)
    .max(30)
    .refine((m) => Number.isInteger(m / 1.5), "Vitesse en metres, par pas de 1,5 m (ex. 9 ou 7.5).")
    .default(9),
  bonusCaracteristiques: schemaBonusFixes,
  bonusAuChoix: schemaBonusAuChoix.optional(),
  pvParNiveau: entier(0, 5).default(0),
  langues: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  traits: z.array(schemaTrait).max(20).default([]),
  // (facultatif) Choix demandes a la creation : lignee, clan, weyrn, taille...
  options: z
    .array(schemaOption)
    .max(5)
    .default([])
    .refine((options) => new Set(options.map((o) => o.id)).size === options.length, "Deux options portent le meme id."),
  // (facultatif) Renommee de depart (un choix d'option peut la remplacer).
  renommee: schemaRenommee.nullable().default(null),
  // (facultatif) Langue du peuple (section "langues") : proposee en plus a un
  // personnage qui joue hors de sa faction (ex. un Orc dans l'Alliance).
  langue: schemaIdReferentiel.optional(),
  // (facultatif) true : un don d'origine en plus de celui de l'historique (Humain).
  donOrigineSupplementaire: z.boolean().default(false),
  // (facultatif) D'ou viennent les traits, pour memoire (ex. "Manuel des joueurs 2024").
  source: z.string().trim().max(120).optional(),
  classesAutorisees: z
    .union([z.literal("toutes"), z.array(schemaIdReferentiel).min(1)], 'Ecris "toutes" ou une liste ["guerrier", ...].')
    .default("toutes"),
});

// --- Classes ---------------------------------------------------------------------

// Maximum d'une ressource de depart : un nombre, ou "le modificateur d'une
// caracteristique, avec un minimum" (ex. Inspiration bardique = mod. CHA, min. 1).
const schemaMaxRessource = z.union([
  entier(0, 999),
  z.strictObject({ modificateur: schemaCaracteristique, minimum: entier(0, 999).default(1) }),
]);

export const SchemaClasse = z.strictObject({
  id: schemaIdReferentiel,
  nom: schemaNom,
  equivalentDnd: z.string().trim().max(60).optional(), // pour memoire, ex. "Roublard"
  // Classe du Manuel des joueurs 2024 a utiliser (le livre WoW s'appuie dessus).
  classeDnd: z.string().trim().max(60).optional(),
  // Classe heroique : normalement a partir du niveau 3 (affichee comme telle).
  heroique: z.boolean().default(false),
  // Specialisations de WoW (Sang, Givre, Impie...) : un choix a la creation.
  specialisations: z
    .array(
      z.strictObject({
        id: schemaIdReferentiel,
        nom: schemaNom,
        description: texte(1000),
        sousClasse: z.string().trim().max(80).optional(), // sous-classe conseillee au niveau 3
      }),
    )
    .max(6)
    .default([]),
  // (facultatif) Sous-classe imposee des la creation (Chevalier de la mort...).
  sousClasseCreation: z.string().trim().max(80).optional(),
  // (facultatif) Type de creature impose par la classe (ex. Mort-vivant).
  typeCreature: schemaNom.optional(),
  // (facultatif) Renommee gagnee en prenant cette classe (ex. Mage : Kirin Tor +3).
  renommee: schemaRenommee.optional(),
  // (facultatif) Restriction "de lore" : seuls ces peuples (et, si precise, ces
  // choix d'options) jouent cette classe, sauf si le MJ autorise le lore libre.
  restrictionLore: z
    .strictObject({
      peuples: z
        .array(z.strictObject({ race: schemaIdReferentiel, choix: z.array(schemaIdReferentiel).min(1).optional() }))
        .min(1),
      message: texte(300),
    })
    .optional(),
  description: texte(4000),
  icone: schemaIcone.optional(), // par defaut : "classe-<id>"
  couleur: schemaCouleur.default("#ffffff"),
  deDeVie: z.literal([6, 8, 10, 12], "Le de de vie doit etre 6, 8, 10 ou 12."),
  caracteristiquesPrincipales: z.array(schemaCaracteristique).max(6).default([]),
  defenseSansArmure: z.array(schemaCaracteristique).max(2).default([]),
  // Jets de sauvegarde maitrises (ex. Guerrier : force et constitution).
  maitriseSauvegardes: z.array(schemaCaracteristique).max(6).default([]),
  // Magie : caracteristique des sorts (jet d'attaque, DD) et rythme de progression.
  caracteristiqueIncantation: schemaCaracteristique.optional(),
  progressionSorts: z.enum(["complete", "demi", "pacte"], 'progressionSorts : "complete", "demi" ou "pacte".').default("complete"),
  ressources: z
    .array(
      z.strictObject({
        ressource: schemaIdReferentiel,
        max: schemaMaxRessource.optional(),
        reposCourt: schemaRegleRepos.optional(),
        reposLong: schemaRegleRepos.optional(),
      }),
    )
    .max(10)
    .default([]),
});

// --- Historiques et dons (D&D 2024) -------------------------------------------------

// Un historique : 3 caracteristiques ou placer +2/+1 (ou +1/+1/+1), un don
// d'origine, deux competences et un outil.
export const SchemaHistorique = z.strictObject({
  id: schemaIdReferentiel,
  nom: schemaNom,
  description: texte(2000),
  caracteristiques: z
    .array(schemaCaracteristique)
    .length(3, "Un historique cite exactement 3 caracteristiques.")
    .refine((c) => new Set(c).size === 3, "Les 3 caracteristiques doivent etre differentes."),
  donOrigine: schemaIdReferentiel,
  competences: z.array(z.string().trim().min(1).max(40)).max(4).default([]),
  outil: z.string().trim().max(80).default(""),
  equipement: texte(1000),
  source: z.string().trim().max(120).optional(),
});

export const CATEGORIES_DON = /** @type {const} */ (["origine", "general", "style-de-combat", "faveur-epique"]);

export const SchemaDon = z.strictObject({
  id: schemaIdReferentiel,
  nom: schemaNom,
  categorie: z.enum(CATEGORIES_DON, 'Categorie : "origine", "general", "style-de-combat" ou "faveur-epique".'),
  description: texte(3000),
  // (facultatif) Reserve a certaines races (ex. dons d'origine humains du livre).
  races: z.array(schemaIdReferentiel).min(1).optional(),
  source: z.string().trim().max(120).optional(),
});

// --- Langues et renommee (chapitres 2 et 4 du livre) ----------------------------------

// Une langue. "tables" : les factions (alliance, horde) dont la table la propose a
// la creation ; "rare" : seulement donnee en jeu par le MJ ; "conseillee" : le
// Commun, l'Orc (au moins une des deux est recommandee).
export const SchemaLangue = z.strictObject({
  id: schemaIdReferentiel,
  nom: schemaNom,
  description: texte(300),
  tables: z.array(schemaIdReferentiel).max(10).default([]),
  rare: z.boolean().default(false),
  conseillee: z.boolean().default(false),
});

// Les paliers de reputation (facon WoW) : un nom et le score minimum.
export const SchemaPalierRenommee = z.strictObject({
  id: schemaIdReferentiel,
  nom: schemaNom,
  min: entier(-100, 1000),
  couleur: schemaCouleur.default("#ffffff"),
});

export const PALIERS_RENOMMEE_PAR_DEFAUT = [
  { id: "hostile", nom: "Hostile", min: -100, couleur: "#cc2a2a" },
  { id: "neutre", nom: "Neutre", min: 0, couleur: "#e5c100" },
  { id: "amical", nom: "Amical", min: 3, couleur: "#2fb52f" },
  { id: "honore", nom: "Honoré", min: 10, couleur: "#2fb58c" },
  { id: "revere", nom: "Révéré", min: 25, couleur: "#2fa8c8" },
  { id: "exalte", nom: "Exalté", min: 50, couleur: "#5fd7ff" },
];

// Une faction de renommee (Forgefer, Kirin Tor...). "faction" : son camp
// (alliance, horde), absent pour une faction neutre. "avantages" : ce que
// chaque palier apporte (affiche sur la fiche, pas applique automatiquement).
export const SchemaFactionRenommee = z.strictObject({
  id: schemaIdReferentiel,
  nom: schemaNom,
  faction: schemaIdReferentiel.nullable().default(null),
  description: texte(2000),
  avantages: z
    .array(z.strictObject({ palier: schemaIdReferentiel, nom: schemaNom, description: texte(2000) }))
    .max(20)
    .default([]),
  source: z.string().trim().max(120).optional(),
});

// --- Metiers (chapitre 3 du livre) ------------------------------------------------------

// Les rangs d'un metier suivent le bonus de maitrise (donc le niveau) : Apprenti
// (+2), Compagnon (+3), Expert (+4), Artisan (+5), Maitre (+6).
export const SchemaRangMetier = z.strictObject({
  id: schemaIdReferentiel,
  nom: schemaNom,
  bonus: entier(2, 6),
  objets: z.string().trim().max(80).default(""), // ex. "objets magiques communs"
});

export const RANGS_METIER_PAR_DEFAUT = [
  { id: "apprenti", nom: "Apprenti", bonus: 2, objets: "objets magiques communs" },
  { id: "compagnon", nom: "Compagnon", bonus: 3, objets: "objets magiques peu communs" },
  { id: "expert", nom: "Expert", bonus: 4, objets: "objets magiques rares" },
  { id: "artisan", nom: "Artisan", bonus: 5, objets: "objets magiques très rares" },
  { id: "maitre", nom: "Maître", bonus: 6, objets: "objets magiques légendaires" },
];

// Un metier : de recolte (Herboristerie, Minage...) ou de production (Alchimie,
// Forge...). "principal" : compte dans la limite de 2 (comme dans WoW) ; les
// metiers secondaires (Cuisine, Peche, Archeologie) sont libres. "test" : le jet
// de recolte. "recettes" : ce que chaque rang permet de fabriquer.
export const SchemaMetier = z.strictObject({
  id: schemaIdReferentiel,
  nom: schemaNom,
  categorie: z.enum(["recolte", "production"], 'Categorie : "recolte" ou "production".'),
  principal: z.boolean().default(true),
  prerequis: z.string().trim().max(200).default(""), // affiche, pas bloque : le MJ juge
  test: z.strictObject({ caracteristique: schemaCaracteristique, competence: schemaNom }).optional(),
  description: texte(3000),
  icone: schemaIcone.optional(),
  recettes: z
    .array(z.strictObject({ rang: schemaIdReferentiel, texte: texte(3000) }))
    .max(10)
    .default([]),
  source: z.string().trim().max(120).optional(),
});

// --- Regles de creation (caracteristiques) -------------------------------------------

// "tirage-4d6" : six fois 4d6, on garde les 3 meilleurs (le serveur lance).
export const METHODES_CARACTERISTIQUES = /** @type {const} */ (["tableau-standard", "achat-de-points", "tirage-4d6"]);

// Valeurs officielles de D&D 5e : elles s'appliquent si le fichier ne dit rien.
export const SchemaReglesCreation = z.strictObject({
  methodes: z
    .array(z.enum(METHODES_CARACTERISTIQUES, 'Methode : "tableau-standard", "achat-de-points" ou "tirage-4d6".'))
    .min(1)
    .default(["tableau-standard", "achat-de-points", "tirage-4d6"]),
  tableauStandard: z
    .array(entier(1, 20))
    .length(6, "Le tableau standard doit contenir exactement 6 valeurs.")
    .default([15, 14, 13, 12, 10, 8]),
  achatDePoints: z
    .strictObject({
      budget: entier(1, 200),
      couts: z
        .record(z.string().regex(/^\d{1,2}$/, "Les scores du tableau des couts s'ecrivent entre guillemets : \"8\"."), entier(0, 100))
        .refine((couts) => {
          const scores = Object.keys(couts).map(Number).sort((a, b) => a - b);
          return scores.length >= 2 && scores.every((s, i) => i === 0 || s === scores[i - 1] + 1);
        }, "Le tableau des couts doit donner un cout pour chaque score, sans trou (8, 9, 10...)."),
    })
    .default({ budget: 27, couts: { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 } }),
  caracteristiqueMaximale: entier(10, 30).default(20),
  // Langues choisies a la creation (si la section "langues" existe).
  languesAuChoix: entier(0, 10).default(3),
  // Renommee de depart d'un personnage joue HORS de sa faction (lore libre) aupres
  // de la faction de son peuple : -3 = Hostile.
  renommeeHorsFaction: entier(-50, 0).default(-3),
  // Metiers principaux au plus (les secondaires sont libres), et leurs rangs.
  metiersPrincipauxMax: entier(0, 10).default(2),
  rangsMetier: z
    .array(SchemaRangMetier)
    .min(1)
    .refine((r) => r.every((x, i) => i === 0 || x.bonus > r[i - 1].bonus), "Les rangs vont du plus bas au plus haut (bonus croissants).")
    .default(RANGS_METIER_PAR_DEFAUT),
  paliersRenommee: z
    .array(SchemaPalierRenommee)
    .min(2)
    .refine((p) => p.every((x, i) => i === 0 || x.min > p[i - 1].min), "Les paliers vont du plus bas au plus haut (min croissants).")
    .default(PALIERS_RENOMMEE_PAR_DEFAUT),
  restrictionsRaceClasse: z.boolean().default(true),
});

export const REGLES_CREATION_PAR_DEFAUT = SchemaReglesCreation.parse({});
