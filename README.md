# cockpit

Donne à Claude Code un profil adapté à ce que tu fais : interface, code, animation, documentation…

Un profil garde les skills, plugins et serveurs MCP utiles, coupe les autres et télécharge les skills qui manquent. Il peut aussi ajouter un prompt système et choisir le modèle. Il vaut pour un dossier ou pour une seule session, et ne touche pas au reste de ta configuration.

## Démarrer

Il faut [Node](https://nodejs.org) 20 ou plus, Git et Claude Code en ligne de commande. Dans le dossier d'un projet :

```
npx github:T0MMMMM/cockpit use front
```

La commande montre ce qui va changer et demande confirmation. Ouvre ensuite une nouvelle session dans ce dossier : elle a le profil. Pour revenir en arrière :

```
npx github:T0MMMMM/cockpit off
```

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
| `leger` | travailler sans skill, plugin ni MCP ajouté |

Ils se combinent : `use prototypage motion` donne les deux. Pour en ajouter un, suis le guide **[Créer un profil](docs/profils.md)**.

## Un dossier ou une seule session

| | `use front` | `session front` |
|---|---|---|
| Vaut pour | toutes les prochaines sessions du dossier | la session lancée |
| Écrit dans le projet | oui, retiré par `off` | non |
| Où | là où Claude Code lit les réglages du dossier | le terminal |

`session` lance Claude Code dans le terminal. Si le dossier a déjà un profil, il est mis de côté pour cette session. Ce qui suit `--` est passé à `claude` :

```
npx github:T0MMMMM/cockpit session code -- --resume
```

Pour reprendre une session lancée ainsi, repasse par `session`. Sinon, elle garde le prompt système du profil mais retrouve les skills, plugins et MCP du dossier.

## Les commandes

| Commande | Effet |
|---|---|
| `list` | les profils disponibles |
| `show <profil>` | ce qu'un profil contient |
| `use <profil> [<profil>…]` | applique un profil au dossier, ou plusieurs combinés (`--yes` : sans confirmation) |
| `session <profil> [<profil>…]` | lance une session avec ce profil |
| `status` | le profil du dossier |
| `off` | retire le profil et remet le dossier comme avant |

Après avoir installé un skill, un plugin ou un serveur MCP, relance `use` : sinon il reste actif malgré le profil.

## Ce qui est écrit chez toi

Avec `use`, dans le dossier `.claude/` du projet :

- `settings.local.json` : seuls les réglages du profil y sont ajoutés ;
- `skills/` : les skills téléchargés ;
- `output-styles/cockpit-profil.md` et `rules/cockpit-profil.md` : les textes du profil ;
- `cockpit.json` : ce qu'il faut défaire avec `off`.

Git ignore ces fichiers, sans que le `.gitignore` du projet change. Un fichier du profil que tu as modifié est gardé par `off`.

Les skills téléchargés sont aussi conservés dans `~/.cockpit/sources`, pour ne pas les reprendre à chaque fois.

## Sécurité

Un profil ne peut contenir ni commande, ni hook, ni permission. Mais un skill est du texte que l'IA suit, et il peut contenir des scripts. Chacun vient donc de son auteur à une version figée, inscrite dans [`sources.yaml`](sources.yaml). `use` montre d'où vient ce qu'il va télécharger.

## Limites

- Seul Claude Code est pris en charge pour l'instant.
- Les skills d'un plugin se gardent ou se coupent ensemble.
- Les skills fournis par Claude et les connecteurs claude.ai restent actifs.
- Un worktree Git ne reprend pas le profil du dossier principal : relances-y `use`.
- Les workers et la compaction d'un profil demandent le [mod](https://github.com/T0MMMMM/a-better-claude-life-mod).

## Développer

```
npm install
npm test
npm run check-sources
```

`check-sources` retélécharge tous les skills, pour repérer ceux qui ont disparu.
