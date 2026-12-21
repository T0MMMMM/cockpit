// Tire au sort des points de départ. Usage : node tirage.mjs [nombre, 1 à 8] [graine]
const SOURCES = [
  "la tour de contrôle : dire peu, faire répéter, une seule voix à la fois",
  "la boîte de vitesses : on ne passe pas n'importe quel rapport à n'importe quel moment",
  "la partition : tout le monde lit le même temps, chacun sa ligne",
  "le jardin : on plante maintenant ce qu'on verra dans trois mois",
  "le marché : l'étal montre l'abondance, on négocie, ça ferme à midi",
  "le bloc opératoire : tout est compté avant, et recompté après",
  "le tarot : une image ouverte, c'est la personne qui trouve le sens",
  "le métro : la carte ment sur les distances pour dire vrai sur les correspondances",
  "la cuisine de restaurant : mise en place, puis tout part en même temps",
  "l'herbier : on garde un exemplaire, à plat, avec la date et le lieu",
  "le phare : un signal lent, reconnaissable à son seul rythme",
  "le puzzle : les bords d'abord, l'image finale est connue",
  "l'escalade : une prise après l'autre, assuré à chaque point",
  "la radio amateur : on tourne un bouton et on tombe sur quelqu'un",
  "le théâtre de marionnettes : on voit les ficelles et on y croit quand même",
  "l'atelier de couture : un patron, des essayages, des ourlets qu'on reprend",
  "la marée : tout est recouvert puis rendu deux fois par jour",
  "le jeu de cartes : une main cachée, une pioche, une défausse",
  "l'horlogerie : cent pièces invisibles pour une aiguille",
  "la bibliothèque : ranger pour que quelqu'un d'autre retrouve",
  "le tatouage : on réfléchit longtemps, on ne revient pas en arrière",
  "la fourmilière : personne ne dirige, des traces guident les suivantes",
  "le train de nuit : on s'endort ici, on se réveille là-bas",
  "la chambre noire : l'image apparaît lentement, dans un bain",
  "l'arbitrage : un geste, un sifflet, et tout le monde a compris",
  "le pain : on attend, on ne peut pas aller plus vite que le levain",
  "la carte au trésor : le chemin compte plus que l'adresse",
  "l'origami : une seule feuille, rien n'est ajouté ni coupé",
  "le standard téléphonique : une personne relie deux personnes à la main",
  "la mue : on quitte une forme entière, on laisse l'ancienne derrière soi",
]
const CONTRAINTES = [
  "aucun texte à l'écran",
  "un seul élément visible à la fois",
  "aucun bouton",
  "tout se fait en maintenant appuyé",
  "l'erreur est le chemin principal",
  "utilisable les yeux fermés",
  "ça se dégrade si on ne s'en sert pas",
  "il faut être deux",
  "la première utilisation est la seule",
  "aucun retour à zéro : tout laisse une trace",
  "ça tient sur un timbre-poste",
  "la durée est imposée : dix secondes, pas une de plus",
  "rien n'est rangé dans une grille, une liste ou des cartes",
  "l'utilisateur part du résultat et remonte",
  "aucune couleur : seulement taille, vide et mouvement",
  "le système propose, la personne ne fait que refuser",
  "ça change selon l'heure",
  "le chargement est le meilleur moment",
  "on ne peut rien annuler, mais tout prévient avant",
  "la personne ne choisit jamais dans une liste",
]
const GESTES = [
  "retire ce qui semble indispensable, puis compense",
  "inverse qui fait le travail",
  "grossis cent fois le plus petit détail",
  "rends visible ce qui est caché d'habitude",
  "fusionne deux étapes qui n'ont rien à voir",
  "ralentis ce que tout le monde accélère",
  "garde le mécanisme, change complètement de matière",
  "fais du cas limite le cas normal",
  "remplace une réponse par une question",
  "traite le décor comme la commande",
  "répète jusqu'à ce que ça devienne autre chose",
  "pousse le défaut au lieu de le corriger",
]

const [count = '4', given = String(Math.floor(Math.random() * 1e6))] = process.argv.slice(2)
if (!/^[1-8]$/.test(count) || !/^\d{1,9}$/.test(given)) {
  console.error('Usage : node tirage.mjs [nombre, 1 à 8] [graine]')
  process.exit(1)
}

// mulberry32 : la même graine redonne le même tirage.
let state = Number(given)
function random() {
  state = (state + 0x6d2b79f5) | 0
  let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
  mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed

  return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
}

function pick(list) {
  const left = [...list]

  return Array.from({ length: Number(count) }, () => left.splice(Math.floor(random() * left.length), 1)[0])
}

const [sources, contraintes, gestes] = [SOURCES, CONTRAINTES, GESTES].map(pick)
console.log(`Tirage, graine ${Number(given)}`)
sources.forEach((source, i) => console.log(`\n${i + 1}. Source : ${source}\n   Contrainte : ${contraintes[i]}\n   Geste : ${gestes[i]}`))
