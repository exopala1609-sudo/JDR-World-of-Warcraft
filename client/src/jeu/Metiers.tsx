import { useState } from "react";
import { rangMetier } from "@partage/creation.js";
import { EVENEMENTS } from "@partage/protocole.js";
import { jeu, useJeu } from "@/core/jeu";
import type { Metier, Personnage, RangMetier, Referentiel } from "@/core/types";

type Resultat = { ok: boolean; erreur?: string };
const signaler = (r: Resultat) => !r.ok && jeu.journaliser(r.erreur ?? "Refus du serveur.", "erreur");

/**
 * Le choix des metiers (ecran de creation, ou fiche quand le MJ l'a ouvert) :
 * comme dans WoW, 2 metiers principaux au plus ; les secondaires sont libres.
 */
export function ChoixMetiers({ referentiel, choisis, surChange }: { referentiel: Referentiel; choisis: string[]; surChange: (ids: string[]) => void }) {
  const max = referentiel.creation.metiersPrincipauxMax;
  const principaux = referentiel.metiers.filter((m) => m.principal);
  const secondaires = referentiel.metiers.filter((m) => !m.principal);
  const nbPrincipaux = choisis.filter((id) => principaux.some((m) => m.id === id)).length;
  const basculer = (m: Metier) => {
    if (choisis.includes(m.id)) return surChange(choisis.filter((id) => id !== m.id));
    if (m.principal && nbPrincipaux >= max) return;
    surChange([...choisis, m.id]);
  };
  const pastille = (m: Metier) => {
    const choisi = choisis.includes(m.id);
    return (
      <button
        key={m.id}
        type="button"
        className={`metier-choix${choisi ? " metier-choix--choisi" : ""}`}
        aria-pressed={choisi}
        disabled={!choisi && m.principal && nbPrincipaux >= max}
        title={`${m.description}${m.prerequis ? `\nPrerequis : ${m.prerequis}` : ""}`}
        onClick={() => basculer(m)}
      >
        {m.nom}
      </button>
    );
  };
  return (
    <div className="metiers-choix">
      <div className="metiers-choix__groupe">
        <span className="metiers-choix__titre">
          Principaux ({nbPrincipaux}/{max})
        </span>
        <div className="metiers-choix__liste">{principaux.map(pastille)}</div>
      </div>
      <div className="metiers-choix__groupe">
        <span className="metiers-choix__titre">Secondaires (libres)</span>
        <div className="metiers-choix__liste">{secondaires.map(pastille)}</div>
      </div>
    </div>
  );
}

/** Les recettes d'un metier : celles des rangs atteints, puis celles du rang suivant (l'objectif, en grise). */
function Recettes({ metier, rang, rangs, speciales, peutNoter, surNoter }: {
  metier: Metier;
  rang: RangMetier;
  rangs: RangMetier[];
  speciales: string[];
  peutNoter: boolean;
  surNoter: (recette: string, ajouter: boolean) => void;
}) {
  const [nouvelle, setNouvelle] = useState("");
  const index = rangs.findIndex((r) => r.id === rang.id);
  const suivant = rangs[index + 1];
  const visibles = metier.recettes.filter((r) => {
    const i = rangs.findIndex((x) => x.id === r.rang);
    return i <= index || (suivant && r.rang === suivant.id);
  });
  return (
    <div className="metier__recettes">
      {visibles.map((r) => {
        const atteint = rangs.findIndex((x) => x.id === r.rang) <= index;
        return (
          <p key={r.rang} className={`metier__recette${atteint ? "" : " metier__recette--objectif"}`}>
            <b>
              {rangs.find((x) => x.id === r.rang)?.nom}
              {atteint ? "" : " (objectif)"} :
            </b>{" "}
            {r.texte}
          </p>
        );
      })}
      {metier.recettes.length === 0 && metier.categorie === "production" && <p className="metier__recette">Recettes : voir le livre (fichiers du MJ).</p>}
      {(speciales.length > 0 || peutNoter) && (
        <p className="metier__recette">
          <b>Recettes speciales :</b> {speciales.length === 0 && "aucune"}
        </p>
      )}
      {speciales.map((r) => (
        <span key={r} className="langues__langue">
          {r}
          {peutNoter && (
            <button type="button" onClick={() => surNoter(r, false)} aria-label={`Retirer ${r}`}>
              ×
            </button>
          )}
        </span>
      ))}
      {peutNoter && (
        <div className="reputation__ajout">
          <input className="champ" value={nouvelle} maxLength={120} placeholder="Nouvelle recette (quete, tresor...)" onChange={(e) => setNouvelle(e.target.value)} />
          <button
            type="button"
            className="bouton"
            disabled={!nouvelle.trim()}
            onClick={() => {
              surNoter(nouvelle.trim(), true);
              setNouvelle("");
            }}
          >
            Noter
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Les metiers sur la fiche : le rang (il suit le niveau), le bouton "Recolter"
 * pour les metiers de recolte, les recettes. Le MJ ouvre le choix des metiers
 * au joueur et note les recettes speciales.
 */
export function Metiers({ p, modifiable }: { p: Personnage; modifiable: boolean }) {
  const referentiel = useJeu((e) => e.referentiel);
  const estMJ = useJeu((e) => e.profil?.role === "mj");
  const [choix, setChoix] = useState<string[] | null>(null); // le choix en cours (fiche ouverte par le MJ)
  if (!referentiel) return null;
  if (!referentiel.metiers.length) {
    return (
      <details open>
        <summary>Metiers</summary>
        <p className="reputation__vide">
          Aucun metier dans le referentiel : ajoute le fichier metiers.json dans le dossier referentiel, puis outils du MJ &gt; Recharger.
        </p>
      </details>
    );
  }
  const rangs = referentiel.creation.rangsMetier;
  const rang = rangMetier(p.niveau, rangs) as RangMetier;
  const pratiques = p.metiers ?? [];
  const peutChoisir = modifiable && (estMJ || Boolean(p.choixMetiers));
  const noter = async (metier: string, recette: string, ajouter: boolean) =>
    signaler(await jeu.demander(EVENEMENTS.PERSONNAGE_RECETTE, { idPersonnage: p.id, metier, recette, ajouter }));
  const valider = async () => {
    const r = await jeu.demander(EVENEMENTS.PERSONNAGE_METIERS_CHOISIR, { idPersonnage: p.id, metiers: choix });
    signaler(r);
    if (r.ok) setChoix(null);
  };

  return (
    <details open>
      <summary>Metiers</summary>
      {pratiques.length === 0 && !choix && <p className="reputation__vide">Aucun metier.</p>}
      {!choix &&
        pratiques.map(({ metier: id, recettes }) => {
          const metier = referentiel.metiers.find((m) => m.id === id);
          if (!metier) return null;
          return (
            <details key={id} className="metier">
              <summary className="metier__ligne">
                <span>
                  {metier.nom}
                  {metier.principal ? "" : " (secondaire)"}
                </span>
                <span className="metier__rang">
                  {rang.nom} (+{rang.bonus})
                </span>
                {metier.test && modifiable && (
                  <button
                    type="button"
                    className="bouton metier__recolter"
                    title={`Test de recolte : ${metier.test.competence}. Le MJ annonce le DD.`}
                    onClick={(e) => {
                      e.preventDefault();
                      jeu.recolter(p.id, id);
                    }}
                  >
                    Recolter
                  </button>
                )}
              </summary>
              <p className="metier__recette">{metier.description}</p>
              {metier.prerequis && <p className="metier__recette">Prerequis : {metier.prerequis}</p>}
              <Recettes metier={metier} rang={rang} rangs={rangs} speciales={recettes} peutNoter={estMJ} surNoter={(r, a) => noter(id, r, a)} />
            </details>
          );
        })}
      {choix && (
        <>
          <ChoixMetiers referentiel={referentiel} choisis={choix} surChange={setChoix} />
          <div className="reputation__ajout">
            <button type="button" className="bouton" onClick={valider}>
              Valider mes metiers
            </button>
            <button type="button" className="bouton" onClick={() => setChoix(null)}>
              Annuler
            </button>
          </div>
        </>
      )}
      {!choix && peutChoisir && (
        <button type="button" className="bouton metier__changer" onClick={() => setChoix(pratiques.map((m) => m.metier))}>
          {estMJ ? "Changer les metiers" : "Choisir mes metiers (ouvert par le MJ)"}
        </button>
      )}
      {!choix && estMJ && p.proprietaire && (
        <button
          type="button"
          className="bouton metier__changer"
          onClick={async () => signaler(await jeu.demander(EVENEMENTS.PERSONNAGE_METIERS_OUVRIR, { idPersonnage: p.id, ouvert: !p.choixMetiers }))}
        >
          {p.choixMetiers ? "Refermer le choix du joueur" : "Ouvrir le choix au joueur"}
        </button>
      )}
    </details>
  );
}
