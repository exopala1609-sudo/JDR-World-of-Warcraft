import { useEffect, useState } from "react";
import { EVENEMENTS } from "@partage/protocole.js";
import { jeu } from "@/core/jeu";
import { Fenetre } from "@/ui/Fenetre";

type Image = { dossier: string; fichier: string; pour: string; obligatoire: boolean; present: boolean; trouve: string | null };

/**
 * La fenetre "Images" du MJ : les images que la table cherche (emblemes,
 * icones de peuple et de classe, portraits), d'apres le referentiel, et celles
 * qui manquent dans ton dossier. Meme liste que "npm run images".
 */
export function FenetreImagesMJ({ position }: { position: { x: number; y: number } }) {
  const [images, setImages] = useState<Image[] | null>(null);
  const [toutes, setToutes] = useState(false);
  const fermer = () => jeu.modifier((e) => ({ fenetres: { ...e.fenetres, imagesMJ: false } }));
  const charger = async () => {
    const r = await jeu.demander(EVENEMENTS.IMAGES_ATTENDUES, {});
    if (r.ok) setImages(r.images as Image[]);
    else jeu.journaliser(r.erreur ?? "Refus du serveur.", "erreur");
  };
  useEffect(() => {
    charger();
  }, []);

  const manquantes = images?.filter((i) => !i.present && i.obligatoire).length ?? 0;
  const visibles = (images ?? []).filter((i) => toutes || !i.present);
  return (
    <Fenetre titre="Images de la table" classe="images-mj" positionInitiale={position} surFermer={fermer}>
      <p className="images-mj__resume">
        {images === null
          ? "Lecture du dossier..."
          : `${images.filter((i) => i.present).length} presente(s), ${manquantes} manquante(s)${manquantes ? "" : " : tout y est !"}. Sans image, la table montre une silhouette ou un blason. Les noms sont des exemples : les noms anglais de WoW et le sexe (race_dwarf_female...) sont reconnus.`}
      </p>
      <div className="images-mj__actions">
        <label>
          <input type="checkbox" checked={toutes} onChange={(e) => setToutes(e.target.checked)} /> Montrer aussi les images presentes
        </label>
        <button type="button" className="bouton" onClick={charger}>
          Actualiser
        </button>
      </div>
      <div className="images-mj__liste">
        {["icones", "portraits"].map((dossier) => (
          <section key={dossier}>
            <h3 className="images-mj__titre">Dossier {dossier}</h3>
            {visibles
              .filter((i) => i.dossier === dossier)
              .map((i) => (
                <div key={i.fichier} className={`images-mj__ligne${i.present ? " images-mj__ligne--ok" : i.obligatoire ? "" : " images-mj__ligne--facultatif"}`}>
                  <span className="images-mj__etat">{i.present ? "✓" : i.obligatoire ? "✗" : "~"}</span>
                  <code title={i.trouve ? `Reconnu : ${i.trouve}` : "Exemple de nom (les noms anglais de WoW marchent aussi)"}>{i.trouve ?? i.fichier}</code>
                  <span>{i.pour}</span>
                </div>
              ))}
          </section>
        ))}
      </div>
    </Fenetre>
  );
}
