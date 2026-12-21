# cockpit

Choisir un profil d'expert pour un dossier, avant d'y lancer une session.

Un profil dit quels skills, plugins et serveurs MCP garder, et peut ajouter un prompt système, un modèle et un effort. Tout le reste est coupé, dans ce dossier seulement. Pour l'instant, seul Claude Code est pris en charge.

## Les profils

| Profil | Pour |
|---|---|
| `front` | des interfaces soignées, accessibles et solides |
| `front-web` | des sites et des pages qui ont une identité (reprend `front`) |
| `front-app` | des applications et tableaux de bord, surtout en React (reprend `front`) |
| `motion` | l'animation d'interface, du geste au texte animé |
| `motion-web` | des pages animées au défilement, avec GSAP (reprend `motion`) |
| `motion-video` | des vidéos écrites en code, avec Remotion (reprend `motion`) |
| `brainstorming` | trouver des idées qu'on n'attend pas, puis les trier |
| `prototypage` | explorer vite des pistes vraiment différentes |
| `code` | écrire et corriger du code, testé et simple |
| `code-architecture` | concevoir avant de coder (reprend `code`) |
| `code-revue` | relire et trouver ce qui casserait vraiment (reprend `code`) |
| `documentation` | écrire de la documentation et des plans d'implémentation |
| `leger` | rien d'ajouté |

Ils se combinent : `use prototypage motion` donne les skills et les prompts système des deux. Ce qu'ils ont en commun n'est mis qu'une fois. Pour le modèle, l'effort, les workers et la compaction, le dernier nommé l'emporte.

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
| `use <profil> [<profil>…]` | montre ce qui va changer, puis applique le profil, ou plusieurs combinés |
| `session <profil> [<profil>…]` | lance Claude Code dans ce terminal avec ce profil, sans toucher au dossier |
| `status` | le profil de ce dossier |
| `off` | retire le profil et remet le dossier comme avant |

Le profil vaut pour les sessions ouvertes ensuite dans ce dossier. Après avoir installé un nouveau skill ou plugin, relance `use` pour qu'il soit pris en compte.

### Un dossier, ou une seule session

- `use` règle le dossier : toutes les sessions ouvertes ensuite l'ont, dans le terminal comme dans l'application.
- `session` ne règle que la session lancée. Si le dossier a déjà un profil, il est mis de côté pour elle. Ce qui suit `--` est passé à `claude` : `session code -- --resume`.

Pour reprendre plus tard une session lancée ainsi, repasse par `session`. Reprise sans, ou ouverte dans l'application avec `/desktop`, elle garde le prompt système du profil mais retrouve les skills, plugins et MCP du dossier.

## Écrire un profil

Un fichier `profiles/<nom>.yaml` :

```yaml
description: Interfaces React accessibles
extends: front
skills: [tdd, gestures]
plugins: [frontend-design@claude-plugins-official]
mcp: ['plugin:design:figma']
system: |
  Tu es expert React. Chaque composant respecte WCAG 2.2 AA.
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
- `extends` reprend un autre profil : les listes et les textes s'ajoutent, le reste est remplacé.
- `system` s'ajoute au prompt système de Claude Code. Il prend la place de ton style de sortie dans ce dossier.
- `instructions` est donné comme une règle du projet, que les sous-agents lisent aussi.
- `effort` : `low`, `medium`, `high` ou `xhigh`.
- `workers` (`claude` ou `gemini`, de 1 à 20) et `compaction` (seuil de 20 à 95 % du contexte) sont appliqués par le [mod](https://github.com/T0MMMMM/a-better-claude-life-mod). Sans lui, ils sont ignorés.
- Un profil ne peut contenir ni commande, ni hook, ni permission. Un champ inconnu est refusé.

Chaque skill cité a sa source dans `sources.yaml` : un dépôt GitHub, un commit exact et un dossier, ou une page web et l'empreinte du texte relu. Il est téléchargé chez son auteur seulement si la personne ne l'a pas déjà. Relis un skill avant d'ajouter sa source : c'est du texte que l'IA suivra, et il peut contenir des scripts.

## Ce qui est écrit dans le projet

`.claude/settings.local.json` (seulement les réglages du profil), `.claude/output-styles/cockpit-profil.md`, `.claude/rules/cockpit-profil.md`, les skills téléchargés dans `.claude/skills/`, et `.claude/cockpit.json` qui retient quoi défaire. Git les ignore, sans toucher au `.gitignore` du projet.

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
