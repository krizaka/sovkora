/**
 * @file translations.publicHome.ts
 * @description The words of the public home and of the packs page (`t.publicHome`), approved with the boards of 2026-12-24
 * (krizaka-internal#3339). Each line is written once for both languages, `w(en, fr)`. No model, service or price is named, and the
 * page says what the product does not do yet.
 */
import { type Localised, localise, w } from "./words";

/** The state of both apps, said in the same words. */
const NOT_DISTRIBUTED = { en: "Test build, not distributed yet.", fr: "Version d’essai, pas encore distribuée." };

const WORDS = {
  skip: w("Skip to content", "Aller au contenu"),
  hero: {
    title1: w("Pick a Studio.", "Choisissez un Studio."),
    title2: w("Leave with a result.", "Repartez avec un résultat."),
    lead: w(
      "A Studio does one job: an image, a video, a checked contract. {brand} brings them together, with chat.",
      "Un Studio fait un travail précis : une image, une vidéo, un contrat vérifié. {brand} les réunit, avec le clavardage.",
    ),
    contact: w("Contact us", "Nous contacter"),
    studios: w("See the Studios", "Voir les Studios"),
    legend: w(
      "Images and video made with AI, in {brand}’s Studios.",
      "Images et vidéo faites par IA, dans les Studios de {brand}.",
    ),
  },
  /** The names of the Studios whose results are shown. */
  studios: {
    miniature: w("Miniature", "Miniature"),
    image: w("Image generation", "Génération d’image"),
    video: w("Video and music", "Vidéo et musique"),
    shot: w("Film shot", "Plan de film"),
    still: w("Still life", "Nature morte"),
  },
  /** What each picture shows, by its id in `content/media-registry.json`. */
  alt: {
    "cable-car": w(
      "An orange cable car above a mountain valley at dawn",
      "Une cabine de téléphérique orange au-dessus d’une vallée de montagne à l’aube",
    ),
    "mini-ironing": w(
      "Two miniature grandmothers in embroidered clothes, around a low table and a basket of oranges",
      "Deux grands-mères miniatures en habits brodés, autour d’une table basse et d’un panier d’oranges",
    ),
    "still-table": w(
      "Bread, olives and lemons on a wooden table by a window",
      "Du pain, des olives et des citrons sur une table de bois, près d’une fenêtre",
    ),
    "mini-skating": w(
      "Miniature figurines skating in front of a snowy wooden cabin",
      "Des figurines miniatures patinent devant une cabane de bois enneigée",
    ),
    riad: w(
      "A Moroccan riad courtyard in warm afternoon light: a tiled fountain, orange trees, carved arches",
      "La cour d’un riad marocain dans la lumière chaude de l’après-midi : une fontaine de zellige, des orangers, des arches sculptées",
    ),
    "duck-keyframe": w(
      "Key frame: a mallard on a workbench, by a window in the rain",
      "Image clé : un colvert sur un établi, près d’une fenêtre sous la pluie",
    ),
    "duck-shot": w(
      "A mallard standing on a workbench, between a laptop and a lamp",
      "Un colvert debout sur un établi, entre un ordinateur portable et une lampe",
    ),
  },
  loop: {
    pause: w("Pause the video", "Mettre la vidéo en pause"),
    play: w("Play the video", "Lire la vidéo"),
  },
  player: {
    play: w("Play with music", "Lire avec la musique"),
    pause: w("Pause", "Pause"),
    mute: w("Mute", "Couper le son"),
    unmute: w("Unmute", "Rétablir le son"),
    volume: w("Volume", "Volume"),
    seek: w("Seek", "Position"),
    speed: w("Speed {rate}×", "Vitesse {rate}×"),
    fullscreen: w("Full screen", "Plein écran"),
    exitFullscreen: w("Exit full screen", "Quitter le plein écran"),
    pictureInPicture: w("Picture in picture", "Image dans l’image"),
    loading: w("Loading", "Chargement"),
    error: w("This video cannot be played.", "Cette vidéo ne peut pas être lue."),
    retry: w("Try again", "Réessayer"),
    time: w("{time} of {duration}", "{time} sur {duration}"),
  },
  results: {
    title: w("What the Studios have made.", "Ce que les Studios ont produit."),
    label: w("Results from the Studios", "Résultats des Studios"),
    given: w("Given", "Donné"),
    got: w("Result", "Reçu"),
    items: {
      miniature: {
        kind: w("A sentence, then an image", "Une phrase, puis une image"),
        given: w(
          "“A tiny winter park in Montreal: figurines skating on a frozen pond, a small plain wooden cabin with a glowing window…”",
          "« Un petit parc d’hiver à Montréal : des figurines patinent sur un étang gelé, une cabane de bois, une fenêtre allumée… »",
        ),
        note: w("The original sentence, shortened.", "Phrase d’origine en anglais, traduite et abrégée."),
        got: w("An image", "Une image"),
      },
      image: {
        kind: w("A sentence, then an image", "Une phrase, puis une image"),
        given: w(
          "“A Moroccan riad courtyard in the late afternoon: a zellige tile fountain, orange trees, carved plaster arches, shafts of warm light…”",
          "“A Moroccan riad courtyard in the late afternoon: a zellige tile fountain, orange trees, carved plaster arches, shafts of warm light…”",
        ),
        note: w("The original sentence, shortened.", "Phrase d’origine, en anglais, abrégée."),
        got: w("An image", "Une image"),
      },
      video: {
        kind: w("A silent shot, then its music", "Un plan muet, puis sa musique"),
        given: w("A 5-second shot, without sound.", "Un plan de 5 secondes, sans son."),
        note: w(
          "The Studio keeps the silent shot and adds its music.",
          "Le Studio garde le plan muet et lui ajoute sa musique.",
        ),
        got: w("The shot, with its music", "Le plan, avec sa musique"),
      },
      shot: {
        kind: w("A key frame, then a shot", "Une image clé, puis un plan"),
        given: w("A key frame, a still image.", "Une image clé, fixe."),
        got: w("A film shot", "Un plan de film"),
      },
    },
  },
  packs: {
    title: w("Packs", "Les packs"),
    short: w(
      "A pack gathers the Studios of one trade or need, and you add it in one step.",
      "Un pack réunit les Studios d’un métier ou d’un besoin, et s’ajoute en une fois.",
    ),
    dot: w("Dot: open its real result.", "Point : ouvrir son résultat réel."),
    /** The page of a pack's recorded result; its model and its sentence are data (`utils/pack-results.ts`). */
    result: {
      see: w("See the result", "Voir le résultat"),
      title: w("Real result", "Résultat réel"),
      sentence: w("The sentence given", "La phrase donnée"),
      model: w("Model", "Modèle"),
      time: w("Time", "Durée"),
      duration: w("{minutes} min {seconds} s", "{minutes} min {seconds} s"),
      file: w("Open the file", "Ouvrir le fichier"),
    },
    all: w("See all packs", "Voir tous les packs"),
    page: {
      title: w("Packs.", "Les packs."),
      lead: w(
        "A pack gathers the Studios of one trade or need. You add it in one step.",
        "Un pack réunit les Studios d’un métier ou d’un besoin. Il s’ajoute en une fois.",
      ),
      steps: [
        {
          title: w("Choose a pack", "Choisissez un pack"),
          text: w(
            "Documents, prospecting, real estate, wellbeing, media.",
            "Documents, prospection, immobilier, bien-être, médias.",
          ),
        },
        {
          title: w("Run a Studio", "Lancez un Studio"),
          text: w("Give a sentence, photos or a document.", "Donnez une phrase, des photos ou un document."),
        },
        {
          title: w("Check the result", "Vérifiez le résultat"),
          text: w(
            "Each job keeps its model and its time. Review before you use it.",
            "Chaque tâche garde son modèle et sa durée. Relisez avant d’utiliser.",
          ),
        },
      ],
      note: w(
        "The packs offered in {brand}’s catalogue today. A result is shown once it has been made and recorded.",
        "Les packs proposés aujourd’hui dans le catalogue de {brand}. Un résultat est montré quand il a été produit et enregistré.",
      ),
    },
    /** The catalogue's packs, by the id the home gives them (`utils/public-packs.ts`), each with one or two of its Studios. */
    items: {
      media: {
        name: w("Media Studios", "Studios média"),
        studios: [
          {
            name: w("Image generation", "Génération d’image"),
            line: w("One sentence, one image.", "Une phrase, une image."),
          },
          {
            name: w("Video with sound", "Vidéo avec son"),
            line: w("A video, then its music.", "Une vidéo, puis sa musique."),
          },
        ],
      },
      documents: {
        name: w("Document Verification", "Vérification de documents"),
        studios: [
          {
            name: w("Compliance check", "Contrôle de conformité"),
            line: w(
              "A lease or contract, checked against the rules of its jurisdiction.",
              "Un bail ou un contrat, passé aux règles de sa juridiction.",
            ),
          },
          {
            name: w("Document authenticity", "Authenticité de document"),
            line: w("A PDF examined for signs of tampering.", "Un PDF examiné pour ses retouches."),
          },
        ],
      },
      french: {
        name: w("French-first documents (Bill 96)", "Documents d’abord en français (Loi 96)"),
        studios: [
          {
            name: w("French version of a document", "Version française d’un document"),
            line: w("Québec usage, doubtful passages flagged.", "Usage québécois, passages douteux signalés."),
          },
          {
            name: w("Bilingual consistency check", "Cohérence bilingue"),
            line: w(
              "What differs between your English and French versions.",
              "Ce qui diffère entre vos versions anglaise et française.",
            ),
          },
        ],
      },
      privacy: {
        name: w("Privacy compliance (Law 25)", "Conformité vie privée (Loi 25)"),
        studios: [
          {
            name: w("Personal-information inventory", "Inventaire des renseignements personnels"),
            line: w("What you hold, where, why, who sees it.", "Ce que vous détenez, où, pourquoi, qui y accède."),
          },
          {
            name: w("Governance policy", "Politique de gouvernance"),
            line: w(
              "Your public policy, in French and English.",
              "Votre politique publique, en français et en anglais.",
            ),
          },
        ],
      },
      prospecting: {
        name: w("Outbound prospecting", "Prospection"),
        studios: [
          {
            name: w("Lead research", "Qualification de prospects"),
            line: w("Your raw list becomes a prioritised dossier.", "Votre liste brute devient un dossier priorisé."),
          },
          {
            name: w("Follow-up sequences", "Séquences de relance"),
            line: w("Your first contacts become follow-ups.", "Vos premiers contacts deviennent des relances."),
          },
        ],
      },
      realEstate: {
        name: w("Real-Estate Studio", "Studio Immobilier"),
        studios: [
          {
            name: w("Real-estate reels", "Reels Immobilier"),
            line: w("Five photos become a Reel ready to publish.", "Cinq photos deviennent un Reel prêt à publier."),
          },
        ],
      },
      insights: {
        name: w("Recommendations & insights", "Recommandations et statistiques"),
        studios: [
          {
            name: w("Data-driven UI", "Interface pilotée par les données"),
            line: w(
              "A CSV and a question become a dashboard.",
              "Un CSV et une question deviennent un tableau de bord.",
            ),
          },
          {
            name: w("Creator suggestions", "Suggestions pour créateurs"),
            line: w(
              "Three titles, a description and tags, to approve.",
              "Trois titres, une description, des mots-clés, à valider.",
            ),
          },
        ],
      },
      wellbeing: {
        name: w("Wellbeing", "Bien-être"),
        studios: [
          {
            name: w("Guided journaling", "Journaling guidé"),
            line: w("Your words, put in order, in your own voice.", "Vos mots, mis en ordre, avec votre voix."),
          },
          {
            name: w("Session preparation", "Préparation de séance"),
            line: w("Your notes become the points to raise.", "Vos notes deviennent les points à aborder."),
          },
        ],
      },
      contributor: {
        name: w("Contributor", "Contributeur"),
        studios: [
          {
            name: w("Read and change code", "Lire et modifier du code"),
            line: w(
              "Proposes changes to your repository, hunk by hunk.",
              "Propose des changements à votre dépôt, bloc par bloc.",
            ),
          },
          {
            name: w("From an issue to a pull request", "D’une issue à une pull request"),
            line: w("A draft pull request, after your approval.", "Une pull request en brouillon, après votre accord."),
          },
        ],
      },
    },
  },
  everywhere: {
    title: w("{brand} everywhere.", "{brand} partout."),
    lead: w(
      "The same Studios on your phone. And on your Mac, {brand} works with your folders without seeing all of them.",
      "Les mêmes Studios sur votre téléphone. Et sur votre Mac, {brand} travaille avec vos dossiers, sans les voir tous.",
    ),
    phone: {
      title: w("On your phone", "Sur votre téléphone"),
      lines: [
        w(
          "Run a Studio: a sentence, a photo or a document, then the result.",
          "Lancez un Studio : une phrase, une photo ou un document, puis le résultat.",
        ),
        w(
          "Ask a question: the answer writes itself as you watch.",
          "Posez une question : la réponse s’écrit sous vos yeux.",
        ),
        w(
          "Find your jobs: their state, and what they made.",
          "Retrouvez vos tâches : leur état, et ce qu’elles ont produit.",
        ),
      ],
      note: w(
        `A real capture of the app. ${NOT_DISTRIBUTED.en}`,
        `Capture réelle de l’application, en anglais. ${NOT_DISTRIBUTED.fr}`,
      ),
    },
    mac: {
      title: w("On your Mac", "Sur votre Mac"),
      lines: [
        w(
          "Connect your Mac to your {brand} workspace: the app never sees or stores your password.",
          "Reliez votre Mac à votre espace {brand} : l’application ne voit ni ne garde votre mot de passe.",
        ),
        w(
          "Share only the folders you choose, and take them back any time.",
          "Donnez accès aux seuls dossiers choisis, et reprenez-le quand vous voulez.",
        ),
        w(
          "Schedule work on a folder: nothing is written there without your consent.",
          "Programmez un travail sur un dossier : rien n’y est écrit sans votre accord.",
        ),
      ],
      note: w(NOT_DISTRIBUTED.en, NOT_DISTRIBUTED.fr),
    },
  },
  start: {
    title: w("One sentence, and the work begins.", "Une phrase, et le travail commence."),
    text: w(
      "Describe your image and open the result. A question? Chat is in the same application.",
      "Décrivez votre image et ouvrez le résultat. Une question ? Le clavardage est dans la même application.",
    ),
  },
  trace: {
    title: w(
      "You choose the model. You see what happened.",
      "Vous choisissez le modèle. Vous voyez ce qui s’est passé.",
    ),
    text: w(
      "For an image or a video, pick from the list. Each job keeps its model, place and time; if it fails, the cause.",
      "Pour une image ou une vidéo, choisissez dans la liste. Chaque tâche garde son modèle, son lieu et sa durée ; si elle échoue, la cause.",
    ),
    note: w(
      "With a hosted model, your request goes to its provider.",
      "Avec un modèle hébergé, votre demande part chez son fournisseur.",
    ),
  },
  atWork: {
    title: w("Already at work.", "Déjà au travail."),
    lines: [
      w(
        "The images, shots and music of our film come from {brand}.",
        "Les images, les plans et la musique de notre film viennent de {brand}.",
      ),
      w(
        "Verikora is being built on {brand}, to read leases.",
        "Verikora se construit sur {brand}, pour lire des baux.",
      ),
    ],
  },
  limits: {
    title: w("What it does not do yet.", "Ce qu’il ne fait pas encore."),
    lines: [
      w(
        "It does not answer from a library of your files.",
        "Il ne répond pas à partir d’une bibliothèque de vos fichiers.",
      ),
      w("Its chat uses a hosted model today.", "Son clavardage utilise aujourd’hui un modèle hébergé."),
      w(
        "It does not replace a review: check before you publish or sign.",
        "Il ne remplace pas une relecture : vérifiez avant de publier ou de signer.",
      ),
    ],
  },
  closing: {
    title: w("Which job would you give it?", "Quel travail aimeriez-\u2060vous lui confier ?"),
    state: w(
      "In development. Access is by invitation; sign-up will open when our goal is reached.",
      "En développement. L’accès se fait sur invitation ; les inscriptions ouvriront quand notre objectif sera atteint.",
    ),
  },
} as const;

export type PublicHomeDictionary = Localised<typeof WORDS>;

export const publicHome: Record<"en" | "fr", PublicHomeDictionary> = {
  en: localise(WORDS, 0),
  fr: localise(WORDS, 1),
};
