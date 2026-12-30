import {
  profile,
  projects,
  experience,
  skills,
  certifications,
  education,
  socials,
} from '../../data/portfolio';
import { researchCaseStudies } from '../../data/research';
import workshopsData from '../../data/assistant/workshops.json';

export interface KnowledgeChunk {
  id: string;
  section:
    | 'profile'
    | 'experience'
    | 'project'
    | 'skills'
    | 'certification'
    | 'education'
    | 'workshop'
    | 'research'
    | 'contact';
  scopeLabel: string;
  title: string;
  slug?: string;
  keywords: string[];
  content: string;
}

let cachedChunks: KnowledgeChunk[] | null = null;

/**
 * Single-source-of-truth knowledge index built strictly from approved portfolio modules.
 */
export function getPortfolioKnowledge(): KnowledgeChunk[] {
  if (cachedChunks) return cachedChunks;

  const chunks: KnowledgeChunk[] = [];

  chunks.push({
    id: 'profile-summary',
    section: 'profile',
    scopeLabel: 'Public Profile',
    title: `${profile.name} — ${profile.title}`,
    keywords: ['shibili', 'mohammed', 'basheer', 'profile', 'who', 'bio', 'overview', 'engineer', 'dubai'],
    content: [
      `Name: ${profile.name}`,
      `Role: ${profile.title}`,
      `Summary: ${profile.bio}`,
      `Earned Certifications Listed: ${profile.certifications.join('; ')}`,
      `Note: Microsoft Sentinel is not documented as production experience in the public portfolio.`,
    ].join('\n'),
  });

  experience.forEach((exp, idx) => {
    const roleLower = exp.role.toLowerCase();
    const isIntern = roleLower.includes('intern');
    const isTrainee = roleLower.includes('trainee');
    const scopeLabel = isIntern
      ? 'Internship Experience (Python · Data Processing · Algorithms · Data Structures)'
      : isTrainee
        ? 'Early-Career Trainee Experience'
        : 'Production Employment History';

    const extraKeywords: string[] = [
      'experience',
      'work',
      'career',
      'employment',
      'history',
      'progression',
      'timeline',
      roleLower,
      exp.organization.toLowerCase(),
      exp.period.toLowerCase(),
    ];

    if (isIntern || isTrainee) {
      extraKeywords.push('intern', 'internship', 'internships', 'early career', 'previous internships');
    }
    if (isIntern) {
      extraKeywords.push(
        'python',
        'data processing',
        'algorithms',
        'data structures',
        'data analysis',
        'wahy',
        'wahy lab solutions',
        '2021'
      );
    } else if (isTrainee) {
      extraKeywords.push('emigo', 'cisco', 'routing', 'switching', '2023');
    } else {
      extraKeywords.push('red road', '2024', '2026', 'network engineer');
    }

    chunks.push({
      id: `experience-${idx}`,
      section: 'experience',
      scopeLabel,
      title: `${exp.role} at ${exp.organization} (${exp.period})`,
      keywords: extraKeywords,
      content: isIntern
        ? `${exp.role} at ${exp.organization} (${exp.period}): ${exp.summary}\nTags: Python, Data Processing, Algorithms, Data Structures.`
        : `${exp.role} at ${exp.organization} (${exp.period}): ${exp.summary}`,
    });
  });

  chunks.push({
    id: 'experience-timeline',
    section: 'experience',
    scopeLabel: 'Complete Employment & Career Progression',
    title: 'Complete Employment History & Career Progression',
    keywords: [
      'employment history',
      'complete employment history',
      'career progression',
      'early career',
      'previous internships',
      'internships',
      'timeline',
      'experience',
      'python',
      'data processing',
      'wahy lab solutions',
      'emigo network experts',
      'red road health solutions',
    ],
    content: experience
      .map((exp) => `- ${exp.period} — ${exp.role}, ${exp.organization}: ${exp.summary}`)
      .join('\n'),
  });

  projects.forEach((proj) => {
    const bulletText = (proj.detailSections ?? [])
      .map((sec) => `${sec.heading}: ${sec.bullets.join(' ')}${sec.note ? ` (${sec.note})` : ''}`)
      .join('\n');

    chunks.push({
      id: `project-${proj.slug}`,
      section: 'project',
      scopeLabel: proj.classification,
      title: proj.title,
      slug: proj.slug,
      keywords: [
        'project',
        proj.title.toLowerCase(),
        proj.category.toLowerCase(),
        ...proj.tags.map((t) => t.toLowerCase()),
        ...proj.aliases.map((a) => a.toLowerCase()),
      ],
      content: [
        `[${proj.classification}] ${proj.title} (${proj.category})`,
        `Overview: ${proj.description}`,
        bulletText,
        `Tags: ${proj.tags.join(', ')}`,
      ]
        .filter(Boolean)
        .join('\n'),
    });
  });

  skills.forEach((group, idx) => {
    chunks.push({
      id: `skills-${idx}`,
      section: 'skills',
      scopeLabel: 'Documented Skills Cluster',
      title: `Skills — ${group.category}`,
      keywords: ['skills', 'stack', 'competencies', group.category.toLowerCase(), ...group.items.map((i) => i.toLowerCase())],
      content: `${group.category}: ${group.items.join(', ')}. Note: Palo Alto & Oracle Cloud appear strictly as fundamentals/familiarity alongside hands-on core stacks; PoCs for SentinelOne, Kaspersky, Bitdefender, SOTI MobiControl, and Scalefusion were non-production evaluations.`,
    });
  });

  certifications.forEach((cert) => {
    chunks.push({
      id: `cert-${cert.id}`,
      section: 'certification',
      scopeLabel: cert.status,
      title: cert.title,
      keywords: ['certification', 'certifications', 'certificate', 'badge', cert.id, cert.issuer.toLowerCase(), cert.badge.toLowerCase()],
      content: `${cert.title} (Issuer: ${cert.issuer}, Status: ${cert.status}): ${cert.summary}`,
    });
  });

  education.forEach((edu, idx) => {
    chunks.push({
      id: `education-${idx}`,
      section: 'education',
      scopeLabel: 'Academic Background',
      title: `${edu.degree} — ${edu.institution}`,
      keywords: ['education', 'degree', 'btech', 'university', 'cgpa', 'apj', 'kalam'],
      content: `${edu.degree} from ${edu.institution} (${edu.duration}, ${edu.score}).`,
    });
  });

  workshopsData.forEach((w) => {
    chunks.push({
      id: w.id,
      section: 'workshop',
      scopeLabel: w.classification,
      title: w.title,
      keywords: ['workshop', 'workshops', 'lab', 'labs', 'iit', 'madras', 'poc', 'sandbox'],
      content: `[${w.classification}] ${w.title}: ${w.summary}`,
    });
  });

  researchCaseStudies.forEach((study) => {
    chunks.push({
      id: `research-${study.slug}`,
      section: 'research',
      scopeLabel: 'Research & Architecture — NOT DEPLOYED',
      title: study.title,
      slug: study.slug,
      keywords: [
        'research',
        'architecture',
        'study',
        'deployed',
        'not deployed',
        study.shortTitle.toLowerCase(),
        study.domain.toLowerCase(),
        ...study.technologyStack.map((t) => t.toLowerCase()),
      ],
      content: [
        `[${study.classification}] ${study.title} (/research#${study.slug})`,
        `Overview: ${study.executiveOverview}`,
        `Proposed Architecture: ${study.proposedArchitecture.join(' ')}`,
        `Security Notes: ${study.securityConsiderations.join(' ')}`,
        `Estimated Cost: ${study.estimatedCosts.summary} (${study.estimatedCosts.disclaimer})`,
        `Important Distinction: This is an architecture research study and is NOT deployed production infrastructure.`,
      ].join('\n'),
    });
  });

  chunks.push({
    id: 'contact-public',
    section: 'contact',
    scopeLabel: 'Approved Public Contact & CV',
    title: 'Contact Information & CV',
    keywords: ['contact', 'email', 'linkedin', 'github', 'whatsapp', 'cv', 'resume', 'download', 'reach'],
    content: [
      `Public Email: ${profile.email}`,
      `CV Download: /cv.pdf (Download CV action)`,
      ...socials.map((s) => `${s.name}: ${s.url}`),
    ].join('\n'),
  });

  cachedChunks = chunks;
  return chunks;
}
