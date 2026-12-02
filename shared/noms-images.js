// Reconnaitre les images du MJ, quel que soit leur nom : "race_dwarf_male.jpg",
// "Race-Nain-Femme.png", "nain.webp", "achievement_character_dwarf_female.png"...
// Utilise par le serveur (liste des images manquantes) ET le navigateur (ecran
// de creation) : code commun, sans dependance.
//
// Principe : on decoupe le nom en mots (separateurs - _ espace, majuscules et
// accents ignores), on retire les mots "de rangement" (race, classe, icone...),
// le sexe et les numeros ; ce qui reste doit etre un des noms de l'element, en
// francais (son identifiant, son nom affiche) ou en anglais (noms de WoW).

/** "Race_BloodElf-Female.png" -> "race-bloodelf-female" (sans extension ni accents). */
export function normaliserNom(nom) {
  return String(nom)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\.[a-z0-9]{2,5}$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const compacter = (nom) => normaliserNom(nom).replace(/-/g, "");

// Mots qui rangent l'image sans dire ce qu'elle montre.
const MOTS_DE_RANGEMENT = new Set([
  "race", "races", "peuple", "classe", "classes", "class", "classicon", "icon", "icone", "icones",
  "achievement", "character", "faction", "factions", "portrait", "portraits", "ui", "inv", "logo", "embleme", "emblem",
]);
const MOTS_MASCULINS = new Set(["male", "masculin", "homme", "man", "m"]);
const MOTS_FEMININS = new Set(["female", "feminin", "femme", "woman", "f"]);

// Les noms anglais de WoW (Achievement_Character_Dwarf_Male...) et quelques
// synonymes, par apparence. L'ordre des mots ne compte pas : "lightforged-draenei"
// reconnait aussi "Draenei_Lightforged_Male.jpg".
export const NOMS_ANGLAIS_RACES = {
  humain: ["human"],
  "humain-kul-tiras": ["kul-tiran", "kul-tiran-human", "kul-tiras", "kultirassien"],
  nain: ["dwarf"],
  "nain-sombrefer": ["dark-iron-dwarf", "dark-iron"],
  terrestre: ["earthen-dwarf", "earthen"],
  gnome: ["gnome"],
  mecagnome: ["mechagnome"],
  "elfe-de-la-nuit": ["night-elf"],
  "elfe-de-sang": ["blood-elf"],
  "elfe-du-vide": ["void-elf"],
  "haut-elfe": ["high-elf"],
  sacrenuit: ["nightborne"],
  draenei: ["draenei"],
  "draenei-sancteforge": ["lightforged-draenei", "lightforged", "sancteforge"],
  worgen: ["worgen"],
  orc: ["orc"],
  "mort-vivant": ["undead", "forsaken", "scourge", "reprouve"],
  tauren: ["tauren"],
  "tauren-haut-roc": ["highmountain-tauren", "highmountain"],
  troll: ["troll"],
  "troll-zandalari": ["zandalari-troll", "zandalari"],
  gobelin: ["goblin"],
  pandaren: ["pandaren"],
  dracthyr: ["dracthyr"],
  vulperin: ["vulpera"],
  haranir: ["haranir"],
};

export const NOMS_ANGLAIS_CLASSES = {
  "chevalier-de-la-mort": ["deathknight"],
  "chasseur-de-demons": ["demonhunter"],
  druide: ["druid"],
  evocateur: ["evoker"],
  rodeur: ["hunter"],
  magicien: ["mage"],
  moine: ["monk"],
  paladin: ["paladin"],
  clerc: ["priest"],
  roublard: ["rogue"],
  chaman: ["shaman"],
  occultiste: ["warlock"],
  guerrier: ["warrior"],
};

/** Ce qu'un nom de fichier montre : { coeur: "bloodelf", mots: "blood|elf", sexe: "feminin" | "masculin" | null }. */
function lireNom(fichier) {
  const mots = normaliserNom(fichier).split("-").filter(Boolean);
  let sexe = null;
  const restants = [];
  for (const mot of mots) {
    if (MOTS_DE_RANGEMENT.has(mot) || /^\d+$/.test(mot)) continue;
    if (MOTS_MASCULINS.has(mot)) sexe = "masculin";
    else if (MOTS_FEMININS.has(mot)) sexe = "feminin";
    else restants.push(mot);
  }
  return { coeur: restants.join(""), mots: [...restants].sort().join("|"), sexe };
}

/**
 * Les fichiers qui montrent un de ces noms : ceux du bon sexe d'abord, puis ceux
 * sans sexe, puis (si "tous") ceux de l'autre sexe ; a sexe egal, dans l'ordre des noms.
 * @param {string[]} fichiers
 * @param {(string | null | undefined)[]} noms
 * @param {{ sexe?: string | null, tous?: boolean }} [options]
 * @returns {string[]}
 */
export function imagesPour(fichiers, noms, { sexe = null, tous = true } = {}) {
  // Chaque nom : en un bloc ("lightforgeddraenei") et en mots tries ("draenei|lightforged").
  const cles = noms.filter(Boolean).map((n) => ({ bloc: compacter(n), mots: normaliserNom(n).split("-").sort().join("|") }));
  const rang = (f) => {
    const { coeur, mots, sexe: s } = lireNom(f);
    const i = cles.findIndex((c) => c.bloc === coeur || c.mots === mots);
    if (i < 0) return null;
    // 0 : le bon sexe (ou aucun sexe demande) ; 1 : image sans sexe ; 2 : l'autre sexe.
    const ecart = !sexe || s === sexe ? 0 : !s ? 1 : 2;
    if (ecart === 2 && !tous) return null;
    // Le bon sexe compte plus que la lignee : un nain Sombrefer masculin prend l'icone
    // d'un nain masculin plutot que celle d'une Sombrefer.
    return ecart * 100 + i;
  };
  return fichiers
    .map((f) => ({ f, r: rang(f) }))
    .filter((x) => x.r !== null)
    .sort((a, b) => a.r - b.r || a.f.localeCompare(b.f, "fr", { numeric: true }))
    .map((x) => x.f);
}

/** Les noms d'une apparence (lignee) puis de son peuple, en francais et en anglais. */
export function nomsDeRace(apparence, race) {
  const ids = [...new Set([apparence, race?.id].filter(Boolean))];
  return ids.flatMap((id) => [id, ...(NOMS_ANGLAIS_RACES[id] ?? []), ...(id === race?.id && race?.nom ? [race.nom] : [])]);
}

/** Les noms d'une classe : identifiant, nom affiche (Voleur), nom anglais (rogue). */
export function nomsDeClasse(classe) {
  return [classe.id, classe.nom, ...(NOMS_ANGLAIS_CLASSES[classe.id] ?? [])];
}

/**
 * L'icone d'un peuple (dossier icones/) pour une apparence et un sexe, ou null.
 * @param {string[]} fichiers
 * @param {string} apparence
 * @param {{ id: string, nom?: string } | null} race
 * @param {string | null} [sexe]
 * @returns {string | null}
 */
export function iconeDeRace(fichiers, apparence, race, sexe = null) {
  return imagesPour(fichiers, nomsDeRace(apparence, race), { sexe })[0] ?? null;
}

/**
 * Les portraits proposes (dossier portraits/) : du bon sexe ou sans sexe. Une
 * lignee (elfe de sang...) n'a que ses propres portraits ; un peuple, les siens.
 * @param {string[]} fichiers
 * @param {string} apparence
 * @param {{ id: string, nom?: string } | null} race
 * @param {string | null} [sexe]
 * @returns {string[]}
 */
export function portraitsDeRace(fichiers, apparence, race, sexe = null) {
  const noms = apparence && apparence !== race?.id ? nomsDeRace(apparence, null) : nomsDeRace(race?.id, race);
  return imagesPour(fichiers, noms, { sexe, tous: false });
}
