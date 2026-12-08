# Come & Eat — correctifs et audit du 3 décembre 2026

**Verdict : correctifs validés en environnement isolé. Non publiés.** La vérification connectée et la migration du projet Supabase de Come & Eat restent nécessaires avant lancement. Aucun paiement, WhatsApp, e-mail, compte de recette ou changement en production pendant ce passage.

## Correctifs et preuves

- **WhatsApp public :** sur la fiche restaurant, ouvrir le numéro professionnel de ce restaurant, sans redirection vers le numéro de la plateforme. L’établissement doit activer le bouton sur son profil vendeur. Un numéro absent ou invalide n’affiche aucun bouton. Trois tests Node réussis (formats locaux / internationaux, refus d’entrées invalides, maintien du format des liens opérationnels). Le HTML du build isolé contient le lien de la fiche de recette.
- **Messagerie :** depuis la fiche restaurant ou Contact, créer un fil, puis le retrouver dans Mon compte. Le restaurant répond dans son espace vendeur, l’équipe dans l’admin. Actualisation automatique sur un fil ouvert au premier plan, historique paginé et marqueurs de lecture. Le formulaire Contact sans envoi a été remplacé par un lien fonctionnel vers la messagerie authentifiée. La migration est limitée à ces deux parcours : aucun lot d’abonnements ou de commandes programmées n’est importé.
- **Données et accès :** 19 migrations de la V1 puis la nouvelle rejouées sur un PostgreSQL isolé (PGlite, schémas d’Auth et Storage recréés pour la recette). Tests réussis : consentement WhatsApp, refus de lecture anonyme, envoi client, réponse du restaurant, répétition sans doublon, isolation entre établissements, non-lus, fermeture. Aucun accès réel Auth/Storage ou WhatsApp n’est déduit de ces tests.
- **Code :** ESLint, TypeScript, `npm run test:ci` et build Next.js passés. Le build utilise une API Supabase locale simulée ; ce n’est pas une vérification de l’environnement Vercel.

## Audit global du site actuel

| Domaine | Résultat | Suite |
| --- | --- | --- |
| Site public | Accueil, catalogue, fiche Alloco, restaurants, fiche Cocody, panier, checkout, Contact et connexion répondent en HTTPS. | Faire la recette iPhone/Android connecté après publication ; aucun avis visuel connecté n’a été émis ici. |
| Comptes et rôles | Visiteurs anonymes redirigés depuis /admin et /vendor. La V1 ne sert pas /account/messages (404). | Tester deux comptes clients et deux restaurants sur un environnement de recette ; vérifier que les droits sont isolés. Les rôles administratifs fins de la V2 restent hors périmètre. |
| Commande, livraison et paiement | Les tests existants passent : calcul côté serveur, horaires, suivi privé, livraison, Wave et espèces, commissions. | Tester un panier réel jusqu’à confirmation sans déduire du HTTP que l’encaissement fonctionne ; Wave reste à confirmation manuelle selon le dépôt. |
| Administration et médias | Tests existants : export CSV, conservation des images et de la configuration, règles d’exposition des médias. | Vérifier les uploads, les droits vendeur/admin et le passage de statut d’une commande avec comptes autorisés. |
| E-mails et notification | Les tests du dépôt passent pour la génération et l’idempotence. | Délivrabilité réelle non vérifiée. La nouvelle messagerie ne dépend pas de l’e-mail. |
| SEO, accessibilité, performance | robots.txt et sitemap.xml répondent. Les ajouts ont des libellés explicites et les pages de messagerie sont marquées non indexables. | Pas de score Lighthouse, de test de lecteur d’écran ni de mesures terrain dans cette passe. |
| Déploiement et données | Dernier workflow de production connu réussi sur `aed95ec`. Le connecteur Supabase accessible ne donne pas accès au projet Come & Eat. | Confirmer l’état des migrations et de la sauvegarde du projet. En particulier, ne pas déclarer la gestion des suspensions opérationnelle en production au seul motif que son code est fusionné. Ne pas lancer un `db push` qui embarque en bloc les anciennes migrations V2. |

## Passage en ligne

Connecter le projet Supabase de Come & Eat (`pazddhyqojhrdinaqryu`) avec les droits autorisés, confirmer l’historique et la possibilité de récupération, puis appliquer sur une base de recette la seule migration de ce lot. Vérifier le trajet client → restaurant → client, l’échec d’accès depuis un autre restaurant, et le lien WhatsApp d’un établissement volontaire sans envoyer de message externe. Tant que les deux parcours ne sont pas validés sous Auth, ne pas fusionner : `main` déclenche le déploiement de production. Après publication autorisée, activer les canaux pour les restaurants concernés, avec leur accord.

## Recette du 8 décembre

- Le projet de production est accessible : les 19 migrations précédentes sont enregistrées, dont la validation et les suspensions. Les tables de messagerie n’y étaient pas installées au moment de la vérification. Aucun changement n’a été fait en production.
- Sur PostgreSQL 17, Supabase Auth et PostgREST isolés, les migrations ont été rejouées sans importer de données réelles. Les comptes fictifs client et restaurant ont échangé un message ; un autre restaurant n’a pas vu le fil. Le lien WhatsApp suit le réglage du bon établissement et aucun message WhatsApp n’a été envoyé.
- Le numéro WhatsApp opérationnel reste disponible pour le gestionnaire du restaurant et l’administration. Le site public ne le révèle via la fonction de contact que si l’établissement l’a autorisé. La seconde migration retire aussi la lecture directe de cette colonne pour les rôles web ordinaires. Aucun numéro ni autre donnée n’est effacé.

### Ordre de déploiement

1. Confirmer une sauvegarde restaurable et l’autorisation de publier. Appliquer **uniquement** `202612030001_restaurant_contact_messaging` pour préparer la messagerie et la lecture privée du contact. Les réglages de contact des restaurants restent désactivés par défaut.
2. Déployer le code qui ne lit plus le numéro directement depuis la fiche restaurant ; vérifier que le catalogue et les écrans restaurant et administration répondent.
3. Appliquer **ensuite** `20261208143244_private_restaurant_whatsapp`. Ne pas grouper les deux migrations avant la mise en ligne de l’application : l’ancienne version utilise des sélections trop larges. Vérifier les deux rôles web et la lecture opérationnelle. Aucun bouton ni messagerie n’est activé pour un établissement sans validation.
