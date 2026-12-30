import { certifications, projects, socials } from '../../data/portfolio';
import { researchCaseStudies } from '../../data/research';

export type AssistantActionId =
  | 'VIEW_PROJECTS'
  | 'VIEW_EXPERIENCE'
  | 'VIEW_SKILLS'
  | 'VIEW_CERTIFICATIONS'
  | 'VIEW_EDUCATION'
  | 'VIEW_WORKSHOPS'
  | 'VIEW_RESEARCH'
  | 'DOWNLOAD_CV'
  | 'OPEN_LINKEDIN'
  | 'OPEN_GITHUB'
  | 'CONTACT_SHIBILI'
  | 'COPY_EMAIL'
  | 'OPEN_WHATSAPP';

export interface ApprovedAction {
  id: AssistantActionId;
  label: string;
}

export interface AssistantProjectCard {
  kind: 'project';
  slug: string;
  title: string;
  classification: string;
  description: string;
  tags: string[];
}

export interface AssistantCertCard {
  kind: 'certification';
  id: string;
  title: string;
  issuer: string;
  badge: string;
  badgeImage: string;
  badgeAlt: string;
  status: string;
  verifyUrl?: string;
}

export interface AssistantResearchCard {
  kind: 'research';
  slug: string;
  title: string;
  shortTitle: string;
  classification: string;
  overview: string;
  costSummary: string;
}

export interface AssistantContactCard {
  kind: 'contact';
  email: string;
  linkedinUrl: string;
  githubUrl: string;
  whatsappUrl: string;
}

export interface AssistantCvCard {
  kind: 'cv';
  title: string;
  subtitle: string;
  href: string;
}

export type AssistantRichCard =
  | AssistantProjectCard
  | AssistantCertCard
  | AssistantResearchCard
  | AssistantContactCard
  | AssistantCvCard;

export const ALLOWLISTED_ACTION_IDS: ReadonlySet<AssistantActionId> = new Set([
  'VIEW_PROJECTS',
  'VIEW_EXPERIENCE',
  'VIEW_SKILLS',
  'VIEW_CERTIFICATIONS',
  'VIEW_EDUCATION',
  'VIEW_WORKSHOPS',
  'VIEW_RESEARCH',
  'DOWNLOAD_CV',
  'OPEN_LINKEDIN',
  'OPEN_GITHUB',
  'CONTACT_SHIBILI',
  'COPY_EMAIL',
  'OPEN_WHATSAPP',
]);

export const ACTION_CATALOG: Record<AssistantActionId, ApprovedAction> = {
  VIEW_PROJECTS: { id: 'VIEW_PROJECTS', label: 'View projects' },
  VIEW_EXPERIENCE: { id: 'VIEW_EXPERIENCE', label: 'View experience' },
  VIEW_SKILLS: { id: 'VIEW_SKILLS', label: 'View skills' },
  VIEW_CERTIFICATIONS: { id: 'VIEW_CERTIFICATIONS', label: 'View certifications' },
  VIEW_EDUCATION: { id: 'VIEW_EDUCATION', label: 'View education' },
  VIEW_WORKSHOPS: { id: 'VIEW_WORKSHOPS', label: 'View workshops' },
  VIEW_RESEARCH: { id: 'VIEW_RESEARCH', label: 'Open research' },
  DOWNLOAD_CV: { id: 'DOWNLOAD_CV', label: 'Download CV' },
  OPEN_LINKEDIN: { id: 'OPEN_LINKEDIN', label: 'LinkedIn' },
  OPEN_GITHUB: { id: 'OPEN_GITHUB', label: 'GitHub' },
  CONTACT_SHIBILI: { id: 'CONTACT_SHIBILI', label: 'Contact section' },
  COPY_EMAIL: { id: 'COPY_EMAIL', label: 'Copy email' },
  OPEN_WHATSAPP: { id: 'OPEN_WHATSAPP', label: 'WhatsApp' },
};

export function sanitizeActions(ids: string[]): ApprovedAction[] {
  const seen = new Set<AssistantActionId>();
  const out: ApprovedAction[] = [];
  for (const raw of ids) {
    if (ALLOWLISTED_ACTION_IDS.has(raw as AssistantActionId)) {
      const id = raw as AssistantActionId;
      if (!seen.has(id)) {
        seen.add(id);
        out.push(ACTION_CATALOG[id]);
      }
    }
  }
  return out.slice(0, 4);
}

/**
 * Deterministically derives approved rich cards & safe navigation actions from the
 * visitor's query and retrieved portfolio chunks (zero AI-supplied HTML or URLs).
 */
export function resolveRichPayload(opts: {
  query: string;
  mode: 'chat' | 'jd_compare';
  matchedSlugs: string[];
}): { actions: ApprovedAction[]; richCards: AssistantRichCard[] } {
  const q = opts.query.toLowerCase();
  const actionIds: AssistantActionId[] = [];
  const richCards: AssistantRichCard[] = [];

  if (opts.mode === 'jd_compare') {
    actionIds.push('VIEW_PROJECTS', 'DOWNLOAD_CV', 'CONTACT_SHIBILI');
    for (const slug of opts.matchedSlugs.slice(0, 2)) {
      const proj = projects.find((p) => p.slug === slug);
      if (proj) {
        richCards.push({
          kind: 'project',
          slug: proj.slug,
          title: proj.title,
          classification: proj.classification,
          description: proj.description,
          tags: proj.tags.slice(0, 4),
        });
      }
    }
    return { actions: sanitizeActions(actionIds), richCards };
  }

  // Certifications query
  if (/\b(certs?|certif(?:icate|icates|ication|ications)?|ccna|az-?104|md-?102|badges?|credentials?)\b/.test(q)) {
    certifications.forEach((c) => {
      richCards.push({
        kind: 'certification',
        id: c.id,
        title: c.title,
        issuer: c.issuer,
        badge: c.badge,
        badgeImage: c.badgeImage,
        badgeAlt: c.badgeAlt,
        status: c.status,
        verifyUrl: c.verifyUrl,
      });
    });
    actionIds.push('VIEW_CERTIFICATIONS', 'DOWNLOAD_CV');
  }

  // CV / Resume query
  if (/\b(cv|resumes?|downloads?)\b/.test(q)) {
    richCards.push({
      kind: 'cv',
      title: 'Mohammed Shibili Basheer — CV',
      subtitle: 'Cloud & Network Security Engineer · PDF',
      href: '/cv.pdf',
    });
    actionIds.push('DOWNLOAD_CV', 'VIEW_EXPERIENCE', 'CONTACT_SHIBILI');
  }

  // Contact query
  if (/\b(contact|reach|email|linkedin|github|whatsapp|hire|talk|connect)\b/.test(q)) {
    const linkedin = socials.find((s) => s.label === 'linkedin')?.url ?? '';
    const github = socials.find((s) => s.label === 'github')?.url ?? '';
    const whatsapp = socials.find((s) => s.label === 'whatsapp')?.url ?? '';
    richCards.push({
      kind: 'contact',
      email: 'shibili227@gmail.com',
      linkedinUrl: linkedin,
      githubUrl: github,
      whatsappUrl: whatsapp,
    });
    actionIds.push('COPY_EMAIL', 'OPEN_LINKEDIN', 'CONTACT_SHIBILI');
  }

  // Research studies
  if (/\b(research|egress|transit gateway|pbr|chrome enterprise|deployed|architecture)\b/.test(q)) {
    const targetStudies = researchCaseStudies.filter(
      (r) =>
        q.includes('research') ||
        q.includes('architecture') ||
        q.includes(r.shortTitle.toLowerCase()) ||
        (q.includes('egress') && r.slug.includes('egress')) ||
        (q.includes('chrome') && r.slug.includes('chrome'))
    );
    const list = targetStudies.length > 0 ? targetStudies : researchCaseStudies;
    list.slice(0, 2).forEach((study) => {
      richCards.push({
        kind: 'research',
        slug: study.slug,
        title: study.title,
        shortTitle: study.shortTitle,
        classification: study.classification,
        overview: study.executiveOverview,
        costSummary: study.estimatedCosts.summary,
      });
    });
    actionIds.push('VIEW_RESEARCH');
  }

  // Specific matched projects (cap at 3 compact cards)
  if (
    /\b(projects?|fortigate|sophos|wireless|fortiap|azure|aws|cloud|m365|entra|intune|defender|syslog|linux|powershell|automate|pocs?|sentinelone|kaspersky)\b/.test(q)
  ) {
    const explicitAll = /\b(all projects|his projects|show projects|show me his projects|my projects)\b/.test(q) || /^projects\??$/i.test(q.trim());
    const pool = explicitAll
      ? projects.slice(0, 3)
      : opts.matchedSlugs
          .map((slug) => projects.find((p) => p.slug === slug))
          .filter((p): p is NonNullable<typeof p> => Boolean(p))
          .slice(0, 2);

    pool.forEach((proj) => {
      if (!richCards.some((rc) => rc.kind === 'project' && rc.slug === proj.slug)) {
        richCards.push({
          kind: 'project',
          slug: proj.slug,
          title: proj.title,
          classification: proj.classification,
          description: proj.description,
          tags: proj.tags.slice(0, 4),
        });
      }
    });
    actionIds.push('VIEW_PROJECTS');
  }

  if (/\b(skills?|stack|tech|competenc(?:y|ies))\b/.test(q)) actionIds.push('VIEW_SKILLS');
  if (
    /\b(experience|career|work|job|employment|progression|timeline|red road|emigo|wahy|intern|internships?|trainee|python|data processing|algorithms?|data structures?|summary|summarize|background|who is)\b/.test(
      q
    )
  ) {
    actionIds.push('VIEW_EXPERIENCE', 'DOWNLOAD_CV');
  }
  if (/\b(education|degree|university|college|cgpa|b\.?tech)\b/.test(q)) actionIds.push('VIEW_EDUCATION');
  if (/\b(workshops?|labs?|iit)\b/.test(q)) actionIds.push('VIEW_WORKSHOPS');

  return {
    actions: sanitizeActions(actionIds),
    richCards: richCards.slice(0, 4),
  };
}
