# cockpit

Choisir un profil d'expert pour un dossier, avant d'y lancer une session.

Un profil dit quels skills, plugins et serveurs MCP garder, et peut ajouter des instructions, un modèle et un effort. Tout le reste est coupé, dans ce dossier seulement. Pour l'instant, seul Claude Code est pris en charge.

## Utiliser

Il faut Node 20 ou plus, Git et Claude Code en ligne de commande. Dans le dossier du projet :

```
npx github:T0MMMMM/cockpit list
npx github:T0MMMMM/cockpit use front
```

| Commande | Effet |
|---|---|
| `list` | les profils disponibles |
| `show <profil>` | ce qu'un profil contient |
| `use <profil>` | montre ce qui va changer, puis applique le profil |
| `status` | le profil de ce dossier |
| `off` | retire le profil et remet le dossier comme avant |

Le profil vaut pour les sessions ouvertes ensuite dans ce dossier. Après avoir installé un nouveau skill ou plugin, relance `use` pour qu'il soit pris en compte.

## Écrire un profil

Un fichier `profiles/<nom>.yaml` :

```yaml
description: Interfaces React accessibles
extends: front
skills: [naming, minimal-diff]
plugins: [frontend-design@claude-plugins-official]
mcp: ['plugin:design:figma']
instructions: |
  Chaque composant respecte WCAG 2.1 AA.
targets:
  claude:
    model: sonnet
    effort: high
    workers:
      - { provider: claude, model: haiku, count: 2 }
    compaction: { threshold: 80 }
```

- Seule `description` est obligatoire.
- Une liste absente garde tout ; une liste vide coupe tout.
- `extends` reprend un autre profil : les listes et les instructions s'ajoutent, le reste est remplacé.
- `effort` : `low`, `medium`, `high` ou `xhigh`.
- `workers` (`claude` ou `gemini`, de 1 à 20) et `compaction` (seuil de 20 à 95 % du contexte) sont appliqués par le [mod](https://github.com/T0MMMMM/a-better-claude-life-mod). Sans lui, ils sont ignorés.
- Un profil ne peut contenir ni commande, ni hook, ni permission. Un champ inconnu est refusé.

Chaque skill cité doit avoir sa source dans `sources.yaml` : un dépôt GitHub, un commit exact et un dossier. Il est téléchargé chez son auteur seulement si la personne ne l'a pas déjà. Relis un skill avant d'ajouter sa source : c'est du texte que l'IA suivra, et il peut contenir des scripts.

## Ce qui est écrit dans le projet

`.claude/settings.local.json` (seulement les réglages du profil), `.claude/rules/cockpit-profil.md`, les skills téléchargés dans `.claude/skills/`, et `.claude/cockpit.json` qui retient quoi défaire. Git les ignore, sans toucher au `.gitignore` du projet.

## Limites

- Les skills d'un plugin se gardent ou se coupent ensemble.
- Les skills fournis par Claude et les connecteurs claude.ai restent ce qu'ils sont.
- Un worktree Git ne reprend pas le profil du dossier principal : il faut y relancer `use`.

## Développer

```
npm install
npm test
npm run check-sources
```
