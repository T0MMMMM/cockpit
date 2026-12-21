# Créer un profil

Ce guide explique ce qu'un profil peut faire, comment en écrire un, l'essayer, puis le publier. Pour seulement utiliser un profil, le [README](../README.md) suffit.

- [Ce qu'un profil peut faire](#ce-quun-profil-peut-faire)
- [Créer son premier profil](#créer-son-premier-profil)
- [Les champs](#les-champs)
- [Reprendre et combiner](#reprendre-et-combiner)
- [Ajouter un skill au catalogue](#ajouter-un-skill-au-catalogue)
- [Essayer un profil](#essayer-un-profil)
- [Publier](#publier)
- [Messages d'erreur](#messages-derreur)

## Ce qu'un profil peut faire

Un profil est un fichier YAML dans `profiles/`. Son nom est celui du fichier : `profiles/api.yaml` donne le profil `api`.

| Un profil peut | Champ |
|---|---|
| choisir les skills gardés, et apporter ceux qui manquent | `skills` |
| choisir les plugins gardés | `plugins` |
| choisir les serveurs MCP gardés | `mcp` |
| ajouter un texte au prompt système | `system` |
| ajouter une règle que les sous-agents lisent aussi | `instructions` |
| choisir le modèle et l'effort | `targets.claude.model`, `targets.claude.effort` |
| annoncer des workers et fixer un seuil de compaction, avec le [mod](https://github.com/T0MMMMM/a-better-claude-life-mod) | `targets.claude.workers`, `targets.claude.compaction` |
| reprendre un autre profil | `extends` |

Un profil ne peut pas :

- contenir une commande, un hook ou une permission : ces champs n'existent pas, et un champ inconnu est refusé ;
- installer un plugin ou un serveur MCP : s'il en manque un, `use` le signale et le profil marche sans ;
- garder une partie seulement des skills d'un plugin : ils vont ensemble ;
- couper les skills fournis par Claude, les connecteurs claude.ai, les skills du projet ou le mod.

## Créer son premier profil

L'exemple crée un profil `api`, pour écrire des API. Il faut Node 20 ou plus, Git et Claude Code en ligne de commande.

**1. Récupère le catalogue.** Pour publier ensuite, fais d'abord un fork sur GitHub et clone ton fork.

```
git clone https://github.com/T0MMMMM/cockpit.git
cd cockpit
npm install
```

**2. Crée `profiles/api.yaml`.**

```yaml
description: Concevoir et écrire des API solides
extends: code
skills: [api-and-interface-design, security-and-hardening]
system: |
  # API

  Une API est une promesse : ce qui est publié est difficile à reprendre.

  - Montre un exemple de requête et de réponse avant d'écrire le code.
  - Donne à toutes les erreurs la même forme.
  - Signale tout changement qui casserait un client existant.
```

**3. Relis-le tel qu'il sera appliqué.** On y voit aussi ce qui vient de `code`.

```
node bin/cockpit.js show api
```

**4. Essaie-le dans un projet**, sans rien y écrire :

```
cd ../mon-projet
node ../cockpit/bin/cockpit.js session api
```

**5. Lance les tests**, depuis le dossier `cockpit` :

```
npm test
```

Il reste à le [publier](#publier), ou à le garder pour toi.

## Les champs

Seule `description` est obligatoire.

### `description`

Une phrase courte, montrée par `list`. Dis à quoi sert le profil, pas ce qu'il contient.

### `skills`, `plugins`, `mcp`

Ces trois listes disent ce qui est gardé. La règle est la même pour les trois :

| Écrit | Effet |
|---|---|
| champ absent | tout est gardé |
| `skills: []` | tout est coupé |
| `skills: [tdd, grilling]` | seuls ceux-là sont gardés |

**`skills`** : les noms des skills. Un skill que la personne n'a pas est téléchargé, à condition d'avoir une source dans `sources.yaml` ([voir plus bas](#ajouter-un-skill-au-catalogue)). Si elle l'a déjà dans son compte, c'est sa version qui sert.

**`plugins`** : l'identifiant complet, comme `frontend-design@claude-plugins-official`. Avec le nom seul, le profil marche aussi, mais `use` ne peut pas donner la commande d'installation à ceux qui n'ont pas le plugin. Pour voir les tiens : `claude plugin list`.

**`mcp`** : le nom du serveur, tel que `claude mcp list` l'affiche. Un serveur apporté par un plugin s'écrit `'plugin:design:figma'`, entre guillemets. Il faut alors garder aussi son plugin : couper un plugin coupe ses serveurs.

```yaml
plugins: [design]
mcp: ['plugin:design:figma']
```

Prends peu de skills. La description de chacun est lue à chaque session, et deux skills sur le même sujet peuvent se contredire.

### `system`

Un texte ajouté au prompt système de Claude Code, qui garde ses propres consignes. Avec `use`, il prend la place du style de sortie choisi par la personne dans ce dossier.

Un bon texte change ce que l'IA ferait d'elle-même :

- commence par un titre `# …` : il sépare les textes quand des profils se combinent ;
- écris des consignes qu'on peut vérifier : « donne à toutes les erreurs la même forme » plutôt que « écris du code de qualité » ;
- garde cinq ou six points ;
- n'y répète pas ce qu'un skill du profil dit déjà.

### `instructions`

Un texte donné comme une règle du projet, que les sous-agents lisent aussi. Sers-t'en pour une consigne qui vaut pour tout le monde, comme la langue des commentaires. Pour le rôle et la méthode, préfère `system`.

Avec `cockpit session`, rien n'est écrit dans le projet : ce texte rejoint le prompt système, et les sous-agents ne le reçoivent pas comme règle.

### `targets`

Les réglages propres à une IA. Seul `claude` existe pour l'instant.

```yaml
targets:
  claude:
    model: sonnet
    effort: high
    workers:
      - { provider: claude, model: haiku, count: 2, effort: low }
    compaction: { threshold: 80 }
```

| Champ | Valeurs | Demande le mod |
|---|---|---|
| `model` | un alias (`opus`, `sonnet`, `haiku`…) ou le nom complet d'un modèle | non |
| `effort` | `low`, `medium`, `high`, `xhigh` | non |
| `workers` | une liste, voir ci-dessous | oui |
| `compaction` | `threshold`, de 20 à 95 : la part du contexte, en %, où compacter | oui |

Pour chaque worker :

| Champ | Valeurs |
|---|---|
| `provider` | `claude` ou `gemini` |
| `model` | le nom du modèle |
| `count` | de 1 à 20 |
| `effort` | facultatif : `low`, `medium`, `high`, `xhigh`, `max` |

Un worker `gemini` passe par le serveur MCP `antigravity`, gardé même si `mcp` ne le cite pas. Sans le mod, `workers` et `compaction` n'ont aucun effet, et `use` le signale.

Ne fixe un modèle ou un effort que si le profil en a besoin : sans eux, la personne garde les siens.

## Reprendre et combiner

`extends` reprend un profil du catalogue, un seul, qui peut lui-même en reprendre un autre. À l'usage, `use prototypage motion` combine plusieurs profils. Les deux suivent les mêmes règles :

| Champ | Résultat |
|---|---|
| `skills`, `plugins`, `mcp` | les listes s'ajoutent, sans doublon |
| `system`, `instructions` | les textes se suivent |
| `model`, `effort`, `workers`, `compaction` | le dernier l'emporte : le profil sur celui qu'il reprend, ou le dernier nommé |

Deux conséquences à connaître :

- **On ne retire rien à un profil repris.** Écrire `skills: []` avec `extends: code` garde tous les skills de `code`. Pour en avoir moins, n'utilise pas `extends`.
- **Une liste absente compte seulement si elle l'est partout.** Si un profil n'a pas `mcp` et que l'autre a `mcp: [antigravity]`, seul `antigravity` est gardé.

## Ajouter un skill au catalogue

`sources.yaml` dit où chercher chaque skill. Rien n'est copié dans ce dépôt : le skill est téléchargé chez son auteur, à la version exacte qui a été relue. Si le skill y est déjà, il n'y a rien à faire.

**1. Lis le skill en entier**, avec ses scripts. C'est du texte que l'IA suivra chez toutes les personnes qui prendront le profil. Refuse-le s'il :

- lance une commande dès son chargement (une ligne avec `` !`commande` ``) ou s'autorise des outils (`allowed-tools`) sans bonne raison ;
- envoie des données quelque part, ou télécharge des consignes que tu ne peux pas relire ;
- contient du texte caché ou des consignes sans rapport avec son sujet.

Vérifie aussi sa licence. Si son en-tête contient `disable-model-invocation: true`, l'IA ne l'utilisera pas d'elle-même : il faudra l'appeler par son nom.

**2. Note le commit que tu as lu.** Pour le dernier du dépôt :

```
git ls-remote https://github.com/addyosmani/agent-skills HEAD
```

**3. Ajoute une ligne à `sources.yaml`** :

```yaml
observability-and-instrumentation: { repo: addyosmani/agent-skills, commit: 6d9652ef3c1d10676d2bd61284e66c86cd3c6b41, path: skills/observability-and-instrumentation }
```

| Champ | Contenu |
|---|---|
| le nom | celui du skill, le même que dans son `SKILL.md` et que dans les profils |
| `repo` | `auteur/projet`, sur GitHub, public |
| `commit` | les 40 caractères ; ni branche, ni tag, ni version courte |
| `path` | le dossier qui contient `SKILL.md`, ou `.` s'il est à la racine du dépôt |

**4. Vérifie qu'il se télécharge** :

```
npm run check-sources
```

Cette commande retélécharge tous les skills du catalogue. GitHub coupe parfois une connexion : relance-la avant de chercher une erreur.

Pour passer à une version plus récente, relis ce qui a changé, puis remplace le commit.

<details>
<summary>Cas rare : un skill montré sur une page web, sans dépôt</summary>

`ux-principles` et `text-animations` viennent d'une page :

```yaml
ux-principles: { page: "https://kenisbuilding.com/resources", sha256: 9e782bdc3086cffee816cc9beaded1661aaa309a711d9f2db3d7eaa854b10af5 }
```

La page doit contenir le texte du skill dans un élément `<div id="<nom>-md">`. `sha256` est l'empreinte de ce texte : s'il change, le téléchargement est refusé jusqu'à une nouvelle relecture. Préfère un dépôt GitHub dès qu'il en existe un.

</details>

## Essayer un profil

Depuis un projet, avec ton clone à côté :

| Commande | Pour |
|---|---|
| `node ../cockpit/bin/cockpit.js show api` | lire le résultat, `extends` compris |
| `node ../cockpit/bin/cockpit.js session api` | l'essayer dans une session, sans rien écrire dans le projet |
| `node ../cockpit/bin/cockpit.js use api` | voir ce qui serait coupé et téléchargé, avant de confirmer |
| `node ../cockpit/bin/cockpit.js off` | le retirer |

Dans la session, vérifie que :

- `/skills` montre les skills attendus ;
- une demande normale suit les consignes de `system` ;
- la même demande sans le profil donne un résultat différent. Sinon, le profil ne sert à rien.

Après avoir modifié le profil, ouvre une nouvelle session. Si tu l'as appliqué avec `use`, relance `use` d'abord.

## Publier

### Dans ce catalogue

**1.** Dans ton fork, crée une branche et ajoute ton profil :

```
git switch -c profil-api
```

**2.** Ajoute une ligne au tableau des profils du [README](../README.md).

**3.** Vérifie :

```
npm test
npm run check-sources
```

`npm test` contrôle que chaque profil est valide et que chaque skill cité a une source.

**4.** Envoie ta branche :

```
git add profiles/api.yaml sources.yaml README.md
git commit -m "Profil api"
git push -u origin profil-api
```

**5.** Ouvre une pull request vers `T0MMMMM/cockpit`. Dis :

- à qui le profil sert, et ce qu'il change par rapport aux profils existants ;
- pour chaque nouvelle source, que tu as lu le skill en entier, et sa licence ;
- ce que tu as essayé, et le résultat.

Un profil est accepté s'il répond à un besoin que les autres ne couvrent pas, si ses textes sont courts et vérifiables, et si ses skills ont été relus. Une fois la pull request fusionnée, tout le monde l'a avec `npx github:T0MMMMM/cockpit use api`.

### Dans ton propre catalogue

Un fork suffit, sans pull request. Ceux qui y ont accès utilisent tes profils avec :

```
npx github:ton-compte/cockpit use api
```

Pour une branche précise : `npx github:ton-compte/cockpit#profil-api use api`.

Ne mets jamais de clé ni d'information privée dans un profil : le texte est copié tel quel chez chaque personne.

## Messages d'erreur

| Message | Que faire |
|---|---|
| `champ inconnu « … »` | corrige le nom ; les champs possibles sont dans le message |
| `« description » est obligatoire` | ajoute une `description` |
| `YAML illisible` | vérifie l'indentation, et mets entre guillemets un texte qui contient `: ` |
| `« … » doit être une liste` | écris `[nom]`, même pour un seul élément |
| `Profil inconnu : …` | le fichier doit être dans `profiles/`, en `.yaml`, avec des minuscules, chiffres et tirets seulement |
| `« extends » tourne en rond` | deux profils se reprennent l'un l'autre : retire un `extends` |
| `Le skill « … » n'a pas de source dans sources.yaml` | [ajoute sa source](#ajouter-un-skill-au-catalogue), ou corrige son nom |
| `« commit » doit être un identifiant complet de 40 caractères` | prends le commit entier, pas sa version courte |
| `pas de SKILL.md dans …` | `path` doit être le dossier du skill, à ce commit |
| `Modifié depuis le dernier profil : …` | un fichier du profil a été changé à la main : renomme-le ou supprime-le, puis relance `use` |
