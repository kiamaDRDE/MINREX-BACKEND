function normalizeFrenchKey(text: string): string {
  return text
    .trim()
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/\s+/g, ' ');
}

const EXACT_TITLE_FR_TO_EN: Readonly<Record<string, string>> = {
  // Assistance
  'Demande qualifiée': 'Request qualified',
  'Nouveau dossier affecté': 'New case assigned',
  'Agent affecté': 'Consular officer assigned',
  'Demande résolue': 'Request resolved',
  "Demande d'assistance résolue": 'Assistance request resolved',
  "Progression de votre dossier d'assistance": 'Update on your assistance case',
  'Demande clôturée': 'Request closed',
  'Dossier clôturé': 'Case closed',
  'Demande rejetée': 'Request rejected',
  'Demande en cours de traitement': 'Request in progress',
  "Demande d'assistance soumise": 'Assistance request submitted',
  "Nouvelle demande d'assistance": 'New assistance request',

  // Associations
  "Demande d'homologation soumise": 'Association approval request submitted',
  "Nouvelle demande d'association": 'New association request',
  'Ajout à une association': 'Added to an association',
  'Compléments requis pour votre association':
    'Additional information required for your association',
  'Félicitations ! Votre association est certifiée':
    'Congratulations! Your association is certified',
  "Dossier d'association non retenu": 'Association application not approved',
  'Association suspendue administrativement':
    'Association administratively suspended',

  // Census (Recensement)
  'Correction demandée sur votre recensement':
    'Correction requested on your census registration',
  'Recensement validé': 'Consular registration approved',
  'Dossier de recensement rejeté': 'Census registration rejected',
  'Nouveau dossier de recensement affecté': 'New census record assigned',
  'Dossier de recensement soumis': 'Census registration submitted',
  'Nouveau dossier de recensement': 'New census record',

  // Access / Security
  'Modification de vos accès': 'Your access permissions were updated',
  'Mot de passe modifié': 'Password updated',
  'Mot de passe réinitialisé': 'Password reset',

  // Mentorship & Talent
  'Nouvelle demande de mentorat': 'New mentorship request',
  'Mentor attribué': 'Mentor assigned',
  'Nouvelle attribution de mentorat': 'New mentorship assignment',
  'Mentorat démarré': 'Mentorship started',
  'Mentorat clôturé': 'Mentorship completed',
  "Nouvelle demande d'accréditation Expert / Mentor":
    'New Expert / Mentor accreditation request',
  'Accréditation Expert & Mentor MTC validée':
    'MTC Expert & Mentor accreditation approved',
  'Accréditation Expert & Mentor MTC activée':
    'MTC Expert & Mentor accreditation activated',
  "Demande d'expertise non retenue": 'Expertise application not approved',

  // Publications
  'Publication soumise': 'Publication submitted',
  'Nouvelle publication à modérer': 'New publication awaiting moderation',
  'Publication validée au Niveau 1': 'Publication approved at Level 1',
  'Complément requis pour votre publication':
    'Revision required for your publication',
  'Publication non retenue': 'Publication not approved',
  "Publication en attente d'approbation finale":
    'Publication awaiting final approval',
  'Votre publication est en ligne !': 'Your publication is now live!',
  "Complément requis par l'autorité supérieure":
    'Revision required by senior authority',
  'Publication rejetée': 'Publication rejected',
  'Publication retirée': 'Publication withdrawn',
};

const EXACT_CONTENT_FR_TO_EN: Readonly<Record<string, string>> = {
  // Assistance
  "Votre demande d'assistance a été qualifiée.":
    'Your assistance request has been qualified.',
  "Un dossier d'assistance vous a été affecté.":
    'An assistance case has been assigned to you.',
  'Un agent consulaire a été affecté à votre demande.':
    'A consular officer has been assigned to your request.',
  "Votre demande d'assistance a été résolue.":
    'Your assistance request has been resolved.',
  "Votre demande d'assistance a été résolue par les services du MINREX.":
    'Your assistance request has been resolved by MINREX services.',
  "Votre dossier d'assistance a été clôturé.":
    'Your assistance case has been closed.',
  "Votre dossier d'assistance consulaire a été clôturé.":
    'Your consular assistance case has been closed.',
  "Votre demande d'assistance a été rejetée. Consultez le motif dans votre espace.":
    'Your assistance request has been rejected. Please check the reason in your portal.',
  'Votre demande est maintenant en cours de traitement.':
    'Your request is now being processed.',
  "Votre demande d'assistance a été enregistrée et transmise au poste consulaire.":
    'Your assistance request has been recorded and forwarded to the consular post.',

  // Associations
  "Une nouvelle demande d'homologation nécessite votre examen.":
    'A new association approval request requires your review.',

  // Census
  'Des corrections sont requises sur votre dossier de recensement. Veuillez consulter les motifs.':
    'Corrections are required on your census file. Please review the details.',
  'Votre inscription consulaire a été validée avec succès.':
    'Your consular registration has been successfully approved.',
  "Votre profil d'expertise a été validé avec votre dossier consulaire. Votre rôle Mentor / Expert est désormais actif et vous pouvez accéder à votre Espace Mentor.":
    'Your expertise profile has been approved along with your consular file. Your Mentor / Expert role is now active and your Mentor Space is unlocked.',
  "Votre dossier de recensement n'a pas pu être validé. Consultez le motif dans votre espace.":
    'Your census registration could not be approved. Please review the reason in your space.',
  'Un dossier de recensement vous a été affecté pour instruction.':
    'A census record has been assigned to you for review.',
  'Votre dossier de recensement a été re-soumis après correction.':
    'Your census registration has been resubmitted after corrections.',
  'Votre dossier de recensement a été soumis au poste consulaire.':
    'Your census registration has been submitted to the consular post.',
  'Un nouveau dossier de recensement nécessite votre examen.':
    'A new census registration requires your review.',

  // Access / Security
  'Vos autorisations sur la plateforme MINREX ont été modifiées.':
    'Your permissions on the MINREX platform have been updated.',
  'Vos autorisations sur la plateforme MINREX ont été rétablies.':
    'Your permissions on the MINREX platform have been restored.',
  'Le mot de passe de votre compte MINREX a été modifié avec succès.':
    'Your MINREX account password has been updated successfully.',
  'Le mot de passe de votre compte MINREX a été réinitialisé avec succès.':
    'Your MINREX account password has been reset successfully.',

  // Mentorship & Talent
  'Une nouvelle demande de mentorat nécessite une attribution.':
    'A new mentorship request requires mentor assignment.',
  'Un mentor a été attribué à votre demande.':
    'A mentor has been assigned to your request.',
  'Une nouvelle demande de mentorat vous a été attribuée.':
    'A new mentorship request has been assigned to you.',
  'Votre mentor a commencé le suivi de votre demande.':
    'Your mentor has started supporting your request.',
  'Votre suivi de mentorat a été finalisé avec succès.':
    'Your mentorship journey has been successfully completed.',
  'Félicitations ! Votre demande « Proposer mon expertise » a été validée. Le rôle Mentor / Expert vous a été automatiquement attribué et votre Espace Mentor est désormais actif.':
    'Congratulations! Your "Offer my expertise" application has been approved. The Mentor / Expert role has been granted automatically and your Mentor Space is now active.',

  // Publications
  'Votre publication a été soumise à la modération.':
    'Your publication has been submitted for moderation.',
};

interface TemplateRule {
  pattern: RegExp;
  replace: (...groups: string[]) => string;
}

const PARAMETERIZED_TITLE_RULES: readonly TemplateRule[] = [
  {
    pattern: /^Escalade critique\s*:\s*(.+)$/i,
    replace: (ref) => `Critical escalation: ${ref}`,
  },
];

const PARAMETERIZED_CONTENT_RULES: readonly TemplateRule[] = [
  {
    pattern: /^Votre inscription consulaire a été validée avec succès\.\s*Identifiant consulaire\s*:\s*(.+?)\.?$/i,
    replace: (consularId) =>
      `Your consular registration has been successfully approved. Consular ID: ${consularId}.`,
  },
  {
    pattern: /^Demande (.+?) \((.+)\) transmise à votre poste\.?$/i,
    replace: (reference, subject) =>
      `Request ${reference} (${subject}) forwarded to your consular post.`,
  },
  {
    pattern: /^(.+?) — Motif\s*:\s*(.+)$/i,
    replace: (subject, reason) => `${subject} — Reason: ${reason}`,
  },
  {
    pattern: /^Votre demande d'homologation pour "(.+)" a été soumise\.?$/i,
    replace: (name) =>
      `Your approval request for "${name}" has been submitted.`,
  },
  {
    pattern: /^Vous avez été ajouté au bureau de l'association "(.+)" avec la fonction\s*:\s*(.+?)\.?$/i,
    replace: (name, role) =>
      `You have been added to the board of the association "${name}" with the role: ${role}.`,
  },
  {
    pattern: /^Le service consulaire a examiné le dossier de "(.+)"\.\s*Motif\s*:\s*(.+)$/i,
    replace: (name, motive) =>
      `The consular service has reviewed the file for "${name}". Reason: ${motive}`,
  },
  {
    pattern: /^L'association "(.+)" a été officiellement enregistrée et certifiée par le MINREX \(N° (.+?)\)\.\s*Elle figure désormais dans l'annuaire officiel\.?$/i,
    replace: (name, code) =>
      `The association "${name}" has been officially registered and certified by MINREX (No. ${code}). It now appears in the official directory.`,
  },
  {
    pattern: /^Votre demande d'enregistrement pour "(.+)" a été rejetée\.\s*Motif\s*:\s*(.+)$/i,
    replace: (name, motive) =>
      `Your registration request for "${name}" has been rejected. Reason: ${motive}`,
  },
  {
    pattern: /^L'enregistrement de "(.+)" a été temporairement suspendu\.\s*Motif\s*:\s*(.+)$/i,
    replace: (name, motive) =>
      `The registration of "${name}" has been temporarily suspended. Reason: ${motive}`,
  },
  {
    pattern: /^La publication "(.+)" a été soumise pour modération\.?$/i,
    replace: (title) =>
      `The publication "${title}" has been submitted for moderation.`,
  },
  {
    pattern: /^Votre publication "(.+)" a passé l'instruction Niveau 1 avec succès et est transmise pour validation finale\.?$/i,
    replace: (title) =>
      `Your publication "${title}" passed Level 1 review and has been forwarded for final approval.`,
  },
  {
    pattern: /^Une modification est demandée pour "(.+)"\.\s*Motif\s*:\s*(.+)$/i,
    replace: (title, comment) =>
      `A revision has been requested for "${title}". Reason: ${comment}`,
  },
  {
    pattern: /^Votre publication "(.+)" a été refusée au Niveau 1\.\s*Motif\s*:\s*(.+)$/i,
    replace: (title, comment) =>
      `Your publication "${title}" was declined at Level 1. Reason: ${comment}`,
  },
  {
    pattern: /^La publication "(.+)" a passé le niveau 1 et attend votre validation\.?$/i,
    replace: (title) =>
      `The publication "${title}" passed Level 1 and is awaiting your approval.`,
  },
  {
    pattern: /^La publication "(.+)" a été formellement approuvée et diffusée sur le portail souverain MINREX\.?$/i,
    replace: (title) =>
      `The publication "${title}" has been officially approved and published on the MINREX portal.`,
  },
  {
    pattern: /^Des corrections complémentaires sont requises pour "(.+)"\.\s*Motif\s*:\s*(.+)$/i,
    replace: (title, comment) =>
      `Additional corrections are required for "${title}". Reason: ${comment}`,
  },
  {
    pattern: /^Votre publication "(.+)" a été définitivement rejetée au Niveau 2\.\s*Motif\s*:\s*(.+)$/i,
    replace: (title, comment) =>
      `Your publication "${title}" was permanently rejected at Level 2. Reason: ${comment}`,
  },
  {
    pattern: /^Votre publication "(.+)" a été retirée et archivée\.?$/i,
    replace: (title) =>
      `Your publication "${title}" has been withdrawn and archived.`,
  },
  {
    pattern: /^(.+?) a soumis son profil d'expertise \((.+)\) pour devenir Expert \/ Mentor MTC\.?$/i,
    replace: (applicant, jobTitle) =>
      `${applicant} submitted their expertise profile (${jobTitle}) to become an MTC Expert / Mentor.`,
  },
  {
    pattern: /^Félicitations ! Votre demande « Proposer mon expertise » a été validée \((.+)\)\.\s*Le rôle Mentor \/ Expert vous a été automatiquement attribué\.?$/i,
    replace: (comment) =>
      `Congratulations! Your "Offer my expertise" application has been approved (${comment}). The Mentor / Expert role has been granted automatically.`,
  },
  {
    pattern: /^Votre demande « Proposer mon expertise » n'a pas pu être validée pour le motif suivant\s*:\s*(.+)$/i,
    replace: (reason) =>
      `Your "Offer my expertise" application could not be approved for the following reason: ${reason}`,
  },
];

export interface LocalizedFieldResult {
  text: string;
  matched: boolean;
}

export function localizeNotification(
  notification: { title: string; content: string },
  lang: string,
): { title: string; content: string } {
  if (lang !== 'en') {
    return { title: notification.title, content: notification.content };
  }
  const titleResult = translateNotificationTitleToEn(notification.title);
  const contentResult = translateNotificationContentToEn(notification.content);
  return {
    title: titleResult.text,
    content: contentResult.text,
  };
}

export function translateNotificationTitleToEn(raw: string): LocalizedFieldResult {
  const normalized = normalizeFrenchKey(raw);
  const exact = EXACT_TITLE_FR_TO_EN[normalized];
  if (exact) {
    return { text: exact, matched: true };
  }

  for (const rule of PARAMETERIZED_TITLE_RULES) {
    const match = normalized.match(rule.pattern);
    if (match) {
      return {
        text: rule.replace(...match.slice(1)),
        matched: true,
      };
    }
  }

  return { text: raw, matched: false };
}

export function translateNotificationContentToEn(raw: string): LocalizedFieldResult {
  const normalized = normalizeFrenchKey(raw);
  const exact = EXACT_CONTENT_FR_TO_EN[normalized];
  if (exact) {
    return { text: exact, matched: true };
  }

  for (const rule of PARAMETERIZED_CONTENT_RULES) {
    const match = normalized.match(rule.pattern);
    if (match) {
      return {
        text: rule.replace(...match.slice(1)),
        matched: true,
      };
    }
  }

  return { text: raw, matched: false };
}
