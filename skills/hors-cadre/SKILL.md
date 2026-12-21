---
name: hors-cadre
description: Trouver des idées qu'on n'attend pas, à partir d'un vrai tirage au sort. À utiliser avant de concevoir une interface, un produit, une animation ou un nom, quand on demande des idées originales, de sortir du cadre, de surprendre, ou quand les propositions se ressemblent toutes.
---

# Hors cadre

Laissé à lui-même, un modèle propose ce qui est le plus probable, et croit varier en changeant la couleur. Le hasard doit donc venir du dehors : c'est un script qui tire, pas toi.

## 1. Dire le problème sans sa solution

Une phrase : qui, dans quelle situation, a besoin de quoi. Sans nommer de forme : « retrouver un reçu en faisant la queue », pas « une page de recherche de reçus ».

## 2. Épuiser l'évident

Écris les trois réponses que n'importe qui donnerait. Elles servent de murs : aucune idée gardée ne doit pouvoir être rangée dans l'une d'elles.

## 3. Tirer

```bash
node "${CLAUDE_SKILL_DIR}/tirage.mjs" 4
```

Le tirage donne pour chaque idée une source, une contrainte et un geste, et une graine qui permet de le refaire (`tirage.mjs 4 <graine>`).

Prends ce qui sort. Un tirage qui te semble absurde est souvent le bon : ne le remplace pas et ne retire pas pour trouver mieux. Ne choisis jamais toi-même une source « au hasard ».

## 4. Transposer le mécanisme, pas le décor

Pour chaque tirage :

1. Nomme ce qui fait marcher la source, en une phrase, sans aucun mot de son univers. Le phare devient « on reconnaît l'émetteur à son rythme, sans rien lire ».
2. Applique ce mécanisme au problème, sous la contrainte, avec le geste.
3. Décris ce que la personne fait et voit, seconde par seconde. Une idée qu'on ne peut pas jouer n'en est pas une.

Un dessin de phare sur la page est un échec : on a pris le décor.

## 5. Trier

Pour chaque idée, estime combien de concepteurs sur cent y seraient arrivés sans tirage. Au-dessus de dix, pousse-la plus loin ou jette-la.

Garde trois idées qui résolvent vraiment le problème de l'étape 1 :

- **Proche** : faisable cette semaine, un détail la rend différente.
- **Franche** : elle change la façon de faire, et ça se défend.
- **Étrange** : elle peut échouer, mais elle apprendra quelque chose.

L'accessibilité et la sécurité ne se négocient pas : si la contrainte tirée exclut quelqu'un (« aucun texte », « les yeux fermés »), prévois l'autre chemin.

## 6. Rendre

Pour chaque idée : un nom, deux phrases sur ce qu'on fait et ce qu'on voit, d'où elle vient (source, contrainte, geste), ce qui peut la faire échouer, et le plus petit prototype qui le dirait. Termine par la graine et par celle que tu essaierais d'abord, avec la raison.
