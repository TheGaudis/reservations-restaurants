# Version 2 : modèle de données (brouillon)

État au 24 novembre 2026. Ce document prépare le remplacement de Google Apps Script et de Google Sheets par un vrai
backend. Rien n'est codé. Les points du § 3 attendent l'avis de Florian et peuvent changer.

## 1. Principe

Les deux restaurants partagent un seul modèle. Un **service** est l'ouverture d'un restaurant un jour donné, et il
porte un **mode** :

- `menu` : un menu unique, sur place. La réservation compte des personnes, au prix cantine (élève, personnel,
  extérieur).
- `items` : plusieurs articles à emporter. Chaque article a son prix, le même pour tous, et son stock.

Le restaurant pédagogique n'ouvre qu'en mode `menu`. L'autre restaurant ouvre dans l'un ou l'autre mode.

Backend envisagé : Convex (mutations transactionnelles, requêtes en direct), déploiement en région UE à vérifier.
Hébergement du site : GitHub Pages, inchangé.

## 2. Schéma

Montants en centimes entiers. Jours en chaînes ISO `YYYY-MM-DD`, heure de Paris. Les champs marqués « import »
sont facultatifs pour accueillir les anciennes lignes de Sheets (§ 5).

```ts
const optionGroup = v.object({
  id: v.string(),
  label: v.string(), // « Garniture », « Sans oignons »
  min: v.number(), // 1 et 1 : un choix obligatoire ; 0 et n : suppléments facultatifs
  max: v.number(),
  choices: v.array(v.object({ id: v.string(), label: v.string() })),
});

const prices = v.object({ student: v.number(), staff: v.number(), external: v.number() });

export default defineSchema({
  // Table de l'authentification, étendue.
  users: defineTable({
    name: v.string(),
    email: v.string(),
    className: v.optional(v.string()),
    role: v.union(v.literal("user"), v.literal("staff"), v.literal("admin")),
    notifyNewDays: v.boolean(), // abonnement volontaire aux ouvertures de jours
  }).index("by_email", ["email"]),

  // Deux lignes créées à l'installation, sans écran de paramètres.
  restaurants: defineTable({
    slug: v.string(),
    name: v.string(),
    description: v.string(),
    allowedModes: v.array(v.union(v.literal("menu"), v.literal("items"))),
    defaultPrices: prices,
  }).index("by_slug", ["slug"]),

  services: defineTable({
    restaurantId: v.id("restaurants"),
    date: v.string(),
    theme: v.string(),
    note: v.string(),
    openedBy: v.optional(v.id("users")), // import : absent
    openedByName: v.optional(v.string()), // import : nom saisi dans l'ancien site
    closesAt: v.number(), // instant de clôture ; par défaut 10 h le jour du service
    status: v.union(v.literal("open"), v.literal("cancelled")),
    detail: v.union(
      v.object({
        mode: v.literal("menu"),
        menu: v.string(),
        capacity: v.number(),
        seatsBooked: v.number(),
        prices: v.optional(prices), // copiés à l'ouverture ; import : absents avant les prix
      }),
      v.object({ mode: v.literal("items") }),
    ),
  }).index("by_restaurant_date", ["restaurantId", "date"]),

  // Mode `items` seulement.
  items: defineTable({
    serviceId: v.id("services"),
    name: v.string(),
    price: v.optional(v.number()), // import : absent pour un plat au ticket
    legacyVoucher: v.optional(v.boolean()), // import : plat « ticket restaurant »
    stock: v.number(),
    booked: v.number(),
    position: v.number(),
    optionGroups: v.array(optionGroup),
  }).index("by_service", ["serviceId"]),

  bookings: defineTable({
    serviceId: v.id("services"),
    userId: v.optional(v.id("users")), // absent : saisie manuelle d'un collègue, ou import
    createdBy: v.optional(v.id("users")), // import : absent
    name: v.string(), // copie du profil au moment de la réservation
    className: v.string(),
    contact: v.string(),
    observation: v.string(),
    status: v.union(v.literal("active"), v.literal("cancelled")),
    detail: v.union(
      v.object({
        mode: v.literal("menu"),
        seats: v.number(),
        // import : absent sur les réservations antérieures aux prix
        guests: v.optional(v.object({ students: v.number(), staff: v.number(), externals: v.number() })),
      }),
      v.object({
        mode: v.literal("items"),
        legacyServiceMode: v.optional(v.union(v.literal("dineIn"), v.literal("takeaway"))), // import
        lines: v.array(
          v.object({
            itemId: v.id("items"),
            quantity: v.number(),
            unitPrice: v.optional(v.number()), // copié à la réservation ; import : absent au ticket
            selections: v.array(v.object({ groupId: v.string(), choiceIds: v.array(v.string()) })),
          }),
        ),
      }),
    ),
    total: v.optional(v.number()), // import : absent sans prix
  })
    .index("by_service", ["serviceId"])
    .index("by_user", ["userId"])
    .index("by_contact", ["contact"]), // rattachement des réservations importées (§ 5)

  pushSubscriptions: defineTable({
    userId: v.id("users"),
    endpoint: v.string(),
    keys: v.object({ p256dh: v.string(), auth: v.string() }),
  }).index("by_user", ["userId"]),
});
```

### Règles portées par le schéma

- La mutation de réservation lit puis met à jour `seatsBooked` ou `booked` dans la même transaction : deux
  réservations simultanées ne dépassent ni la capacité ni le stock.
- Les pages publiques lisent ces compteurs et ne lisent jamais `bookings`. Aucune donnée personnelle ne sort sans
  connexion.
- Les prix se copient : restaurant → service à l'ouverture → réservation. Un changement de tarif ne modifie pas le
  passé.
- Une annulation change `status` et rend les places ; elle ne supprime pas la ligne.
- Convex n'a pas de contrainte d'unicité : la mutation d'ouverture vérifie l'index `by_restaurant_date`, la mutation
  de réservation vérifie qu'un utilisateur n'a pas déjà une réservation active sur le service.

## 3. Décisions provisoires, à valider avec Florian

Chaque ligne donne le choix retenu pour l'instant et ce qu'un changement d'avis coûterait.

| # | Question | Choix provisoire | Si on change |
| --- | --- | --- | --- |
| 1 | Clôture des réservations | Un instant `closesAt` par service, 10 h par défaut, modifiable par un collègue. Après, l'utilisateur ne réserve, ne modifie et n'annule plus ; un collègue le peut encore. | Annulation ouverte plus tard, ou deux heures distinctes : un second champ sur `services`. |
| 2 | Deux modes le même jour dans un restaurant | Non : un service par restaurant et par jour. | Retirer la vérification d'unicité ; le calendrier et l'impression doivent alors afficher deux services. |
| 3 | « Sur place / à emporter » et plat « ticket restaurant » | Supprimés. Le mode `menu` remplace le ticket ; le mode `items` est à emporter. | Remettre un choix sur la réservation `items`. |
| 4 | Limite en mode `items` au-delà du stock par article | Aucune. | Un plafond de commandes ou des créneaux de retrait : champs nouveaux sur `services`. |
| 5 | Options d'un article (garniture, ingrédient en moins) | Sans effet sur le prix, portées par l'article. | Un supplément payant : un prix par choix dans `optionGroup`. |
| 6 | Options ou choix entre plusieurs menus en mode `menu` | Pas modélisé. | Même prix et même capacité : `optionGroups` sur le service `menu` et un décompte des choix sur la réservation. Prix ou capacités distincts : à repenser. |
| 7 | Plusieurs réservations d'une personne sur un service | Une seule, qu'elle modifie. Elle y ajoute ses invités, extérieurs compris. | Retirer la vérification ; « ma réservation » devient une liste. |
| 8 | Notifications | Confirmation, modification ou annulation par un collègue, rappel avant le service. Ouverture d'un nouveau jour sur abonnement volontaire. Push sur téléphone, e-mail en secours. | Liste d'événements à ajuster ; pas d'effet sur le schéma. |
| 9 | Qui crée un compte | Les adresses de l'établissement (MBN, académie). Un extérieur vient comme invité. | Inscription ouverte : protection contre les abus, validation par un administrateur. |

## 4. Décisions prises

- Connexion obligatoire pour réserver. Le calendrier, les menus, les prix et les places restantes restent publics.
- Trois rôles : `user` réserve et gère ses réservations ; `staff` ouvre les jours, voit et modifie toutes les
  réservations des deux restaurants, en ajoute à la main ; `admin` attribue les rôles.
- Tout compte commence en `user`. Un administrateur le promeut.
- Le SSO de l'établissement (CAS, MBN) reste l'objectif. Le schéma ne dépend pas de la méthode de connexion ; une
  inscription avec l'adresse MBN permettra de retrouver le compte par e-mail le jour du passage au CAS.

## 5. Reprise des données de Sheets

Tout l'historique entre dans les mêmes tables. Les champs « import » du schéma existent pour cela, et chaque écran
doit les accepter.

- Jours R1 → services `menu` ; jours R2 et leurs plats → services `items`. `openedByName` reprend le nom saisi.
- Réservations R1 sans décompte élèves, personnels, extérieurs : `seats` seul, sans `guests` ni `total`.
- Plat « ticket restaurant » : `legacyVoucher`, sans `price`.
- Réservations R2 : l'ancienne feuille écrit une ligne par plat, sans identifiant de commande. L'import regroupe en une
  réservation les lignes de même date, nom, contact, classe, mode, observation et jour de saisie. Deux commandes
  distinctes d'une même personne le même jour fusionnent.
- Aucune réservation importée n'a de compte. À la première connexion, les réservations dont `contact` égale l'adresse
  vérifiée reçoivent le `userId` du nouveau compte.
- `closesAt` importé : 10 h le jour du service.

## 6. Connexion

En attendant le CAS : mot de passe, ou code à usage unique envoyé par e-mail, avec la bibliothèque officielle Convex
Auth. Le code par e-mail sert aussi à vérifier l'adresse à l'inscription et à réinitialiser un mot de passe.

- L'inscription refuse une adresse hors des domaines de l'établissement (§ 3, point 9).
- Un compte ne réserve qu'après vérification de son adresse. Le rattachement de l'historique (§ 5) en dépend.
- Clés d'accès (passkeys) : souhaitées, mais la bibliothèque officielle ne les gère pas (vérifié le 24 novembre 2026).
  À reprendre si elle les ajoute.

## 7. Règles d'accès

Le serveur vérifie le rôle dans chaque fonction Convex, avec une fonction commune. Masquer un bouton dans l'interface
ne protège rien.

| Action | Anonyme | `user` | `staff` | `admin` |
| --- | --- | --- | --- | --- |
| Lire restaurants, services, articles, prix, places et portions restantes | oui | oui | oui | oui |
| Lire `openedBy`, `openedByName` | non | non | oui | oui |
| Lire des réservations | non | les siennes | toutes | toutes |
| Réserver pour soi (une réservation active par service) | non | avant `closesAt` | oui | oui |
| Modifier ou annuler sa réservation | non | avant `closesAt` | oui | oui |
| Ajouter une réservation pour un tiers, en texte libre ou rattachée à un compte | non | non | oui | oui |
| Modifier ou annuler la réservation d'un autre | non | non | oui | oui |
| Ouvrir, modifier un service ; gérer ses articles ; changer `closesAt` | non | non | oui | oui |
| Annuler un service | non | non | oui | oui |
| Imprimer les listes | non | non | oui | oui |
| Modifier nom, description et tarifs par défaut d'un restaurant | non | non | non | oui |
| Modifier son profil (nom, classe, notifications) | non | oui | oui | oui |
| Lister les comptes, attribuer les rôles | non | non | non | oui |

Précisions :

- Les requêtes publiques renvoient des objets construits champ par champ. Elles ne renvoient jamais un document
  `bookings` ni un champ réservé aux collègues.
- Une réservation ajoutée par un collègue et rattachée à un compte apparaît dans la liste de cette personne, qui la
  modifie aux mêmes conditions que les siennes.
- Un collègue écrit après `closesAt` ; la capacité et le stock s'appliquent à lui aussi.
- Annuler un service ne supprime rien. L'écran annonce le nombre de réservations touchées et demande confirmation ;
  le service et ses réservations passent à `cancelled`, et chaque personne reçoit une notification.
- Un nouveau tarif par défaut vaut pour les services ouverts ensuite. Un service déjà ouvert garde ses prix copiés.
- Un administrateur ne retire pas son propre rôle s'il est le dernier administrateur.
- Le premier administrateur crée son compte comme tout le monde, puis change son `role` à la main dans le tableau de
  bord Convex. Aucun code pour cela.

## 8. Reste à définir

- Mises en page d'impression, différentes pour chaque restaurant.
- Rappel avant le service : la veille ou le matin.
