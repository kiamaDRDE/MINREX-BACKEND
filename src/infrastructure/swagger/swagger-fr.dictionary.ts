export interface SwaggerOperationTranslation {
  summary?: string;
  description?: string;
}

export interface SwaggerFrenchDictionary {
  info: {
    title: string;
    description: string;
  };
  tags: Record<string, string>;
  summaries: Record<string, string>;
  descriptions: Record<string, string>;
  responses: Record<string, string>;
}

/**
 * French translation dictionary for Swagger UI (strictly EN / FR).
 * Every tag, summary, description, and response falls back cleanly to canonical English if unmapped.
 */
export const SWAGGER_FR_DICTIONARY: SwaggerFrenchDictionary = {
  info: {
    title: 'API MINREX',
    description:
      'Documentation officielle de la plateforme souveraine MINREX (Camerounais de la Diaspora)',
  },
  tags: {
    Health: 'Santé du système',
    Internationalization: 'Internationalisation (i18n)',
    Authentication: 'Authentification',
    Users: 'Utilisateurs',
    'Access Control': 'Contrôle d’accès (RBAC)',
    'Diplomatic Network': 'Réseau diplomatique et consulaire',
    Census: 'Recensement consulaire',
    'Census - Agent Processing': 'Recensement - Instruction consulaire',
    'Census - Documents': 'Recensement - Justificatifs',
    'Assistance & Protection': 'Assistance et protection consulaire',
    'Assistance & Protection - Agent': 'Assistance et protection - Instruction poste',
    'Assistance & Protection - Admin & Central Supervision':
      'Assistance et protection - Administration et supervision centrale',
    Talent: 'Talents de la diaspora',
    'Talent - Administration': 'Talents - Administration et validation',
    Mentorship: 'Mentorat',
    'Mentorship - Mentor': 'Mentorat - Espace mentor',
    'Mentorship - Administration': 'Mentorat - Administration',
    Associations: 'Associations de la diaspora',
    'Associations - Agent Processing': 'Associations - Instruction consulaire',
    Publications: 'Publications et actualités',
    'Publications - Agent & Moderation': 'Publications - Modération et validation',
    Notifications: 'Notifications',
    Chatbot: 'Assistant virtuel MINREX (Chatbot)',
  },
  summaries: {
    // Health & i18n
    'Check API, database, and Redis health':
      'Vérifier l’état de santé de l’API, de PostgreSQL et de Redis',
    'List enabled platform languages':
      'Lister les langues actives de la plateforme',

    // Authentication
    '[DEV ONLY] Set user status to ACTIVE and mark email as verified':
      '[DEV UNIQUEMENT] Activer un compte utilisateur et marquer l’e-mail comme vérifié',
    '[DEV ONLY] Grant PLATFORM_ADMIN role to a user account for testing':
      '[DEV UNIQUEMENT] Attribuer le rôle PLATFORM_ADMIN à un compte pour les tests',
    'Register a new MINREX user account':
      'Créer un nouveau compte utilisateur MINREX',
    'Verify the email address of a MINREX account':
      'Vérifier l’adresse e-mail d’un compte MINREX',
    'Request a new email verification token':
      'Demander un nouveau jeton de vérification d’e-mail',
    'Sign in using an email address or username':
      'Se connecter avec une adresse e-mail ou un nom d’utilisateur',
    'Discover enabled authentication methods and OTP delivery capabilities':
      'Découvrir les méthodes d’authentification et capacités OTP activées',
    'Request a 6-digit login OTP via SMS or Email fallback':
      'Demander un code OTP de connexion à 6 chiffres par SMS ou e-mail',
    'Verify a 6-digit OTP and open an authenticated session':
      'Vérifier un code OTP à 6 chiffres et ouvrir une session authentifiée',
    'Initiate consular identity login with birth date and 2FA OTP dispatch':
      'Initier la connexion par identité consulaire avec date de naissance et envoi OTP 2FA',
    'Complete consular identity authentication with the 2FA OTP code':
      'Finaliser l’authentification par identité consulaire avec le code OTP 2FA',
    'Refresh access token and rotate the refresh token':
      'Renouveler le jeton d’accès et effectuer la rotation du jeton de rafraîchissement',
    'Sign out from the current session':
      'Se déconnecter de la session courante',
    'Get the current user and authorization context':
      'Obtenir l’utilisateur connecté et son contexte d’autorisations',
    'Update current user profile and language preference':
      'Mettre à jour le profil et la langue préférée de l’utilisateur connecté',
    'Change current user account password':
      'Modifier le mot de passe du compte de l’utilisateur connecté',

    // Users
    'List user accounts': 'Lister les comptes utilisateurs',
    'List active agents assigned to a diplomatic post':
      'Lister les agents actifs affectés à un poste diplomatique',
    'Get a single user account': 'Consulter un compte utilisateur',
    'Update a user account': 'Mettre à jour un compte utilisateur',
    'Update the status of a user account':
      'Mettre à jour le statut d’un compte utilisateur',

    // Access Control
    'List available roles': 'Lister les rôles disponibles',
    'List available permissions': 'Lister les permissions disponibles',
    'List role assignments for a user':
      'Lister les attributions de rôles d’un utilisateur',
    'Assign a role to a user': 'Attribuer un rôle à un utilisateur',
    'Revoke a role assignment': 'Révoquer une attribution de rôle',

    // Diplomatic Network
    'List countries': 'Lister les pays',
    'Create a country': 'Créer un pays',
    'List diplomatic post types': 'Lister les types de postes diplomatiques',
    'Create a diplomatic post type': 'Créer un type de poste diplomatique',
    'List diplomatic posts': 'Lister les postes diplomatiques',
    'Get a single diplomatic post': 'Consulter un poste diplomatique',
    'Create a diplomatic post': 'Créer un poste diplomatique',
    'Update a diplomatic post': 'Mettre à jour un poste diplomatique',
    'List services of a diplomatic post':
      'Lister les services d’un poste diplomatique',
    'Create a service inside a diplomatic post':
      'Créer un service au sein d’un poste diplomatique',
    'Update a diplomatic post service':
      'Mettre à jour un service d’un poste diplomatique',
    'List geographic coverages of a diplomatic post':
      'Lister les couvertures géographiques d’un poste diplomatique',
    'Create a geographic coverage for a diplomatic post':
      'Créer une couverture géographique pour un poste diplomatique',
    'Update a geographic coverage': 'Mettre à jour une couverture géographique',

    // Census
    'Create my census draft': 'Créer mon brouillon de recensement',
    'Get my current census record': 'Consulter mon dossier de recensement courant',
    'Update my census draft or correction':
      'Mettre à jour mon brouillon ou ma correction de recensement',
    'Submit my census record for consular review':
      'Soumettre mon dossier de recensement pour instruction consulaire',
    'Assign a census record to an active consular agent of the post':
      'Affecter un dossier de recensement à un agent consulaire actif du poste',

    // Assistance
    'List active consular assistance protocols and steps':
      'Lister les protocoles d’assistance consulaire actifs et leurs étapes',
    'Get details of a specific assistance protocol by UUID or code':
      'Consulter le détail d’un protocole d’assistance par UUID ou code',
    'Create an assistance request': 'Créer une demande d’assistance consulaire',
    'List my assistance requests': 'Lister mes demandes d’assistance',
    'Get one of my assistance requests': 'Consulter une de mes demandes d’assistance',
    'Add a consular note to a post assistance case':
      'Ajouter une note consulaire à un dossier d’assistance du poste',
    'Advance the official protocol step on a post assistance case':
      'Faire avancer l’étape officielle du protocole sur un dossier d’assistance du poste',
    'Escalate a post assistance case to central MINREX (persisted in DB)':
      'Escalader un dossier d’assistance du poste vers la supervision centrale MINREX',
    'List all assistance protocols including inactive ones (Admin)':
      'Lister tous les protocoles d’assistance y compris inactifs (Admin)',
    'Create a new consular assistance protocol category and its steps':
      'Créer une nouvelle catégorie de protocole d’assistance et ses étapes',
    'Restore the 7 sovereign MINREX protocols to their canonical definitions':
      'Restaurer les 7 protocoles souverains MINREX à leurs définitions canoniques',
    'Update an assistance protocol category and its operational steps':
      'Mettre à jour une catégorie de protocole d’assistance et ses étapes',
    'Delete a custom assistance protocol category (system protocols are protected)':
      'Supprimer une catégorie personnalisée de protocole d’assistance (protocoles système protégés)',
    'List all assistance cases across all diplomatic posts (Global supervision)':
      'Lister tous les dossiers d’assistance sur l’ensemble des postes (Supervision globale)',
    'Get full details of any assistance case across the network':
      'Consulter le détail complet d’un dossier d’assistance sur tout le réseau',
    'Add a persistent consular note to an assistance case':
      'Ajouter une note consulaire persistante à un dossier d’assistance',
    'Validate and persist the next protocol step on an assistance case':
      'Valider et enregistrer l’étape suivante du protocole sur un dossier d’assistance',
    'Escalate an assistance case to central MINREX supervision (persisted in DB)':
      'Escalader un dossier d’assistance vers la supervision centrale MINREX',
    'Resolve an assistance case from global supervision':
      'Résoudre un dossier d’assistance depuis la supervision globale',
    'Close an assistance case from global supervision':
      'Clôturer un dossier d’assistance depuis la supervision globale',

    // Talent & Mentorship
    'List approved diaspora talents who opted into the talent directory':
      'Lister les talents validés de la diaspora inscrits dans l’annuaire',
    'Get the authenticated diaspora member expertise application status':
      'Consulter le statut de la candidature d’expertise du membre connecté',
    'Submit or update an expertise/mentor accreditation application':
      'Soumettre ou mettre à jour une candidature d’expertise / mentorat',
    'Get one approved talent profile': 'Consulter un profil talent validé',
    'List diaspora expertise/mentor applications for admin validation':
      'Lister les candidatures d’expertise / mentorat à valider par l’administration',
    'Approve a pending expertise application and grant the MENTOR_EXPERT role':
      'Valider une candidature d’expertise en attente et attribuer le rôle MENTOR_EXPERT',
    'Reject a pending expertise application with a reason':
      'Rejeter une candidature d’expertise en attente avec un motif',

    // Associations
    'Create a new diaspora association draft':
      'Créer un nouveau brouillon d’association de la diaspora',
    'List associations created by or including the current user':
      'Lister les associations créées par l’utilisateur ou dont il est membre',
    'Official directory of recognized Cameroonian associations (APPROVED)':
      'Annuaire officiel des associations camerounaises reconnues (APPROVED)',
    'Get comprehensive details of an association':
      'Obtenir le détail exhaustif d’une association',
    'Update association details (Draft or Correction required)':
      'Mettre à jour les informations de l’association (Brouillon ou Correction requise)',
    'Officially submit the association dossier for consular review':
      'Soumettre officiellement le dossier d’association pour instruction consulaire',
    'Upload a supporting document for the association (bylaws, receipt, etc.)':
      'Téléverser une pièce justificative pour l’association (statuts, récépissé, etc.)',
    'List all association members and board officers':
      'Lister tous les membres et dirigeants du bureau de l’association',
    'Add a new member or board officer':
      'Ajouter un nouveau membre ou responsable au bureau',
    'Update the role or title of an association member':
      'Mettre à jour le rôle ou le titre d’un membre de l’association',
    'Remove or revoke a board member from the association':
      'Retirer ou révoquer un membre du bureau de l’association',
    'Consular review queue for associations':
      'File d’instruction consulaire des associations',
    'Start consular review of an association dossier (UNDER_REVIEW)':
      'Prendre en charge l’instruction d’un dossier d’association (UNDER_REVIEW)',
    'Request additional documents or motivated corrections (CORRECTION_REQUIRED)':
      'Demander des compléments ou corrections motivées (CORRECTION_REQUIRED)',
    'Officially approve and certify an association (APPROVED)':
      'Valider et certifier officiellement une association (APPROVED)',
    'Permanently reject an association registration request with legal motive (REJECTED)':
      'Rejeter définitivement une demande d’enregistrement avec motif légal (REJECTED)',
    'Administratively suspend a certified association (SUSPENDED)':
      'Suspendre administrativement une association certifiée (SUSPENDED)',

    // Publications
    'Official and community news feed (published articles)':
      'Fil d’actualités officiel et communautaire (articles publiés)',
    'List publications authored by the current user':
      'Lister les publications rédigées par l’utilisateur connecté',
    'Get publication details by slug or UUID':
      'Obtenir le détail d’une publication par son slug ou son UUID',
    'Create a draft publication, article, or official notice':
      'Créer un brouillon de publication, d’article ou de communiqué',
    'Update a draft or address a correction request':
      'Modifier un brouillon ou répondre à une demande de correction',
    'Submit a publication for Level 1 review (PENDING_LEVEL1_REVIEW)':
      'Soumettre la publication pour examen de Niveau 1 (PENDING_LEVEL1_REVIEW)',
    'Delete a publication (author draft or administrative deletion)':
      'Supprimer une publication (brouillon auteur ou suppression administrative)',
    'Level 1 moderation queue (consular agents / territorial moderators)':
      'File de modération Niveau 1 (agents consulaires / modérateurs territoriaux)',
    'Level 2 final approval queue (Post Managers / MINREX Central Directorate)':
      'File d’approbation finale Niveau 2 (Chefs de Poste / Direction Centrale MINREX)',
    'Level 1 decision: advance to Level 2, request correction, or reject':
      'Décision Niveau 1 : transmission au Niveau 2, demande de correction ou rejet',
    'Level 2 decision: final approval and sovereign publication':
      'Décision Niveau 2 : approbation finale et mise en ligne souveraine',
    'Enable or disable featured spotlight status (Success Story / major alert)':
      'Activer ou désactiver la mise à la une (Success Story / alerte majeure)',
    'Archive an expired or withdrawn publication':
      'Archiver une publication expirée ou retirée du fil',

    // Notifications
    'Get paginated notifications of current user':
      'Consulter les notifications paginées de l’utilisateur connecté',
    'Get unread notifications count for badge':
      'Obtenir le nombre de notifications non lues',
    'Mark all unread notifications as read':
      'Marquer toutes les notifications non lues comme lues',
    'Mark all unread notifications as read (POST alias)':
      'Marquer toutes les notifications non lues comme lues (alias POST)',
    'Mark a notification as read': 'Marquer une notification comme lue',
    'Archive a notification': 'Archiver une notification',
    'Get notification preferences': 'Consulter les préférences de notification',
    'Update notification preferences':
      'Mettre à jour les préférences de notification',

    // Chatbot
    'Ask a question to the MINREX virtual assistant':
      'Poser une question à l’assistant virtuel MINREX',
    'Get contextual starter suggestions':
      'Obtenir les suggestions contextuelles de démarrage',
  },
  descriptions: {
    'Returns the active languages configured in the MINREX platform registry and the default locale.':
      'Retourne les langues actives configurées dans le registre de la plateforme MINREX ainsi que la langue par défaut.',
    'Initializes the association file, assigns the creator as President/Legal Representative, and links it to the competent consular post.':
      'Initialise le dossier d’association, assigne le créateur comme Président/Représentant légal et le rattache au poste consulaire compétent.',
    'Paginated search with filters by country, city, category, and diplomatic post.':
      'Recherche paginée avec filtres par pays, ville, catégorie et poste diplomatique.',
    'Returns general information, board members, and for members/agents: attached documents and review history.':
      'Renvoie les informations générales, le bureau, ainsi que les pièces jointes et l’historique d’instruction pour les membres et agents.',
    'Verifies mandatory documents, transitions status to SUBMITTED, and notifies the competent diplomatic post.':
      'Vérifie les pièces obligatoires, passe le statut à SUBMITTED et notifie le poste diplomatique compétent.',
    'Allows the President, members, or consular agents to view the complete roster of members and officers.':
      'Permet au Président, aux membres ou aux agents consulaires de consulter la liste complète des adhérents et dirigeants.',
    'Restricted to the legal representative / president. The target user must be registered on the platform.':
      'Réservé au représentant légal / président. L’utilisateur cible doit être inscrit sur la plateforme.',
    'Paginated list of association dossiers awaiting consular review or approval for posts assigned to the agent.':
      'Liste paginée des dossiers d’associations en attente d’instruction ou de validation pour les postes affectés à l’agent.',
    'Grants digital consular certification and publishes the association in the official directory.':
      'Accorde la certification consulaire numérique et publie l’association dans l’annuaire officiel.',
    'Paginated search filterable by publication type, consular scope, thematic tag, or featured status.':
      'Recherche paginée filtrable par type de publication, portée consulaire, mot-clé thématique ou mise à la une.',
    'Displays all statuses (drafts, pending Level 1/Level 2 review, published, correction required).':
      'Affiche tous les statuts (brouillons, en attente N1/N2, publiées, corrections requises).',
    'List of submitted publications awaiting first-level verification.':
      'Liste des publications soumises en attente de vérification de premier niveau.',
    'List of publications that passed Level 1 review and await final publishing clearance.':
      'Liste des publications ayant franchi le Niveau 1 et en attente du visa final de publication.',
    'Processes natural-language queries with RAG verification and read-only tools scoped to the authenticated citizen.':
      'Traite les requêtes en langage naturel avec vérification RAG et outils en lecture seule dédiés au citoyen connecté.',
    'Returns relevant prompt suggestions based on the current screen visited by the diaspora member.':
      'Retourne des suggestions pertinentes selon l’écran actuellement consulté par le membre de la diaspora.',
  },
  responses: {
    'Supported platform languages returned successfully.':
      'Langues supportées par la plateforme retournées avec succès.',
    'Authenticated user and current authorization context returned successfully.':
      'Utilisateur connecté et contexte d’autorisation retournés avec succès.',
    'User profile updated successfully.':
      'Profil utilisateur mis à jour avec succès.',
    'Account password changed successfully.':
      'Mot de passe du compte modifié avec succès.',
    'Association draft created.': 'Brouillon d’association créé.',
    'List of user associations.': 'Liste des associations de l’utilisateur.',
    'Paginated official directory results.':
      'Résultats paginés de l’annuaire officiel.',
    'Association details.': 'Détail de l’association.',
    'Association record updated.': 'Dossier d’association mis à jour.',
    'Association submitted for review.': 'Association soumise pour instruction.',
    'Document recorded.': 'Document enregistré.',
    'List of association members.': 'Liste des membres de l’association.',
    'Member added successfully.': 'Membre ajouté avec succès.',
    'Member updated.': 'Membre mis à jour.',
    'Member revoked successfully.': 'Membre révoqué avec succès.',
    'Consular review queue.': 'File d’attente consulaire.',
    'Association dossier taken under review.': 'Dossier pris en charge.',
    'Correction request sent to the declarant.':
      'Demande de correction transmise au déclarant.',
    'Association approved and certified.': 'Association approuvée et certifiée.',
    'Association rejected.': 'Association rejetée.',
    'Association administratively suspended.':
      'Association suspendue administrativement.',
    'Paginated published items.': 'Publications publiées paginées.',
    'List of author publications.': 'Liste des publications de l’auteur.',
    'Publication details.': 'Détail de la publication.',
    'Publication draft created.': 'Brouillon de publication créé.',
    'Publication updated.': 'Publication mise à jour.',
    'Publication submitted successfully.': 'Publication soumise avec succès.',
    'Publication deleted.': 'Publication supprimée.',
    'Paginated Level 1 queue.': 'File Niveau 1 paginée.',
    'Paginated Level 2 queue.': 'File Niveau 2 paginée.',
    'Level 1 decision recorded.': 'Décision Niveau 1 enregistrée.',
    'Level 2 decision recorded and publication released.':
      'Décision Niveau 2 enregistrée et publication diffusée.',
    'Featured status updated.': 'Statut de mise à la une mis à jour.',
    'Publication archived.': 'Publication archivée.',
    'Structured administrative answer with official sources, direct action cards, and follow-up suggestions.':
      'Réponse administrative structurée avec sources officielles, cartes d’actions directes et suggestions.',
    'Contextual chatbot starter suggestions.':
      'Suggestions contextuelles de démarrage du chatbot.',
  },
};
