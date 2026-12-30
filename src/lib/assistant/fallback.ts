import {
  certifications,
  education,
  experience,
  profile,
  skills,
  socials,
} from '../../data/portfolio';
import { resolveRichPayload, type ApprovedAction, type AssistantRichCard } from './actions';
import { retrieveRelevantKnowledge } from './retrieval';

export interface FallbackResponse {
  text: string;
  actions: ApprovedAction[];
  richCards: AssistantRichCard[];
}

function buildJdComparisonFallback(jdText: string): FallbackResponse {
  const lower = jdText.toLowerCase();
  const retrieval = retrieveRelevantKnowledge(jdText, 'jd_compare');
  const rich = resolveRichPayload({
    query: jdText,
    mode: 'jd_compare',
    matchedSlugs: retrieval.matchedSlugs,
  });

  const matchingSkills: string[] = [];
  skills.forEach((group) => {
    group.items.forEach((item) => {
      const tokens = item.toLowerCase().split(/[\s,&/]+/).filter((t) => t.length >= 3);
      if (tokens.some((t) => lower.includes(t))) {
        matchingSkills.push(item);
      }
    });
  });

  if (/\b(python|data processing|algorithms?|data structures?)\b/.test(lower)) {
    matchingSkills.push('Python, Data Processing, Algorithms & Data Structures (Wahy Lab Solutions internship)');
  }

  const missingCandidates = [
    ['kubernetes', 'Kubernetes / container orchestration'],
    ['terraform', 'Terraform (IaC)'],
    ['ansible', 'Ansible configuration management'],
    ['gcp', 'Google Cloud Platform (GCP)'],
    ['splunk', 'Splunk'],
    ['sentinel', 'Microsoft Sentinel (not documented in public portfolio)'],
    ['cisco ise', 'Cisco ISE'],
    ['crowdstrike', 'CrowdStrike'],
    ['siem', 'Dedicated production SIEM administration (only centralized Linux syslog & flow logs are documented)'],
  ];

  const notDocumented = missingCandidates
    .filter(([kw]) => lower.includes(kw))
    .map(([, label]) => `- ${label}`);

  if (notDocumented.length === 0) {
    notDocumented.push(
      '- Any specialized frameworks, vendor tools, or seniority requirements mentioned in the job description outside the stacks listed above should be confirmed directly with Shibili.'
    );
  }

  const text = [
    'Comparing the pasted job description against Shibili’s documented portfolio (**Portfolio search mode**):',
    '',
    '### 1. Relevant experience',
    ...experience.map((e) => `- **${e.role}** at **${e.organization}** (${e.period}): ${e.summary}`),
    '',
    '### 2. Directly matching technical skills',
    matchingSkills.length > 0
      ? matchingSkills.slice(0, 8).map((s) => `- ${s}`).join('\n')
      : '- Core network security (FortiGate, Sophos, VPN/SD-WAN), multi-cloud Azure & AWS, and M365/Entra ID/Intune fundamentals appear relevant—review detailed skill clusters below.',
    '',
    '### 3. Related or transferable experience',
    '- **Centralized Linux Syslog & Flow Logs**: Host hardening, ingestion validation, Wireshark, and WinDbg triage.',
    '- **IT Automation & Early Python Internship**: PowerShell scripts, Task Scheduler wrappers, Power Apps, Power Automate, and an earlier Python data processing internship at Wahy Lab Solutions (AUG 2021 – SEP 2021).',
    '- **Non-production Evaluations / Research**: Endpoint & MDM PoCs (SentinelOne, Kaspersky, Bitdefender, SOTI MobiControl, Scalefusion) and two non-deployed architecture studies.',
    '',
    '### 4. Skills not documented in the portfolio',
    ...notDocumented,
    '',
    '### 5. Recommended projects and certifications',
    `- Certifications: ${certifications.map((c) => c.badge).join(', ')}.`,
    `- Highlighted work: ${retrieval.chunks.filter((c) => c.section === 'project').slice(0, 3).map((c) => c.title).join(', ') || 'FortiGate & Sophos Firewalls, Multi-Cloud Infrastructure'}.`,
    '',
    '### 6. Suggested discussion topics',
    '- Multi-site FortiGate/Sophos SD-WAN & IPsec VPN operations.',
    '- Hybrid Azure (AVD, Windows 365, VNets/NSGs) and AWS (VPC/WorkSpaces) infrastructure.',
    '- Entra ID Conditional Access, Intune/Autopilot rollouts, and centralized Linux syslog hardening.',
  ].join('\n');

  return { text, ...rich };
}

/**
 * Deterministic local knowledge engine derived from the original Ping Me search logic.
 * Handles offline, unconfigured key, timeout, and quota-exceeded responses accurately.
 */
export function buildLocalFallbackResponse(
  rawQuery: string,
  mode: 'chat' | 'jd_compare'
): FallbackResponse {
  const query = rawQuery.trim();
  if (mode === 'jd_compare') {
    return buildJdComparisonFallback(query);
  }

  const lower = query.toLowerCase();
  const retrieval = retrieveRelevantKnowledge(query, 'chat');
  const rich = resolveRichPayload({
    query,
    mode: 'chat',
    matchedSlugs: retrieval.matchedSlugs,
  });

  // Explicit deterministic checks for direct portfolio intents
  if (/\b(cv|resume|download)\b/.test(lower)) {
    return {
      text: `You can download **${profile.name}’s** CV directly below, or explore his full experience timeline and certifications.`,
      actions: rich.actions.length ? rich.actions : resolveRichPayload({ query: 'cv contact', mode: 'chat', matchedSlugs: [] }).actions,
      richCards: rich.richCards,
    };
  }

  if (/\b(certs?|certif(?:icate|icates|ication|ications)?|ccna|az-?104|md-?102|badges?|credentials?)\b/.test(lower)) {
    return {
      text: `Shibili has earned three industry certifications:\n${certifications.map((c) => `- **${c.title}** (${c.issuer}) — ${c.summary}`).join('\n')}`,
      ...rich,
    };
  }

  if (/\b(contact|reach|email|linkedin|github|whatsapp)\b/.test(lower) && !/\b(project|skill|azure|aws|fortigate|sophos)\b/.test(lower)) {
    return {
      text: `You can reach **${profile.name}** via **${profile.email}**, or connect through LinkedIn, GitHub, and WhatsApp below.`,
      ...rich,
    };
  }

  if (/\b(internships?|early career)\b/.test(lower)) {
    const earlyRoles = experience
      .slice(1)
      .map((e) => `- **${e.role}** at **${e.organization}** (${e.period}): ${e.summary}`)
      .join('\n');
    return {
      text: `Shibili’s documented early-career trainee and internship roles:\n\n${earlyRoles}`,
      ...rich,
    };
  }

  if (/\b(who is|summarize|summary|introduce|about shibili|professional experience|employment history|career progression|experience timeline)\b/.test(lower)) {
    const prodExp = experience
      .map((e) => `- **${e.role}** at **${e.organization}** (${e.period}): ${e.summary}`)
      .join('\n');
    return {
      text: [
        `**${profile.name}** is a **${profile.title}**.`,
        '',
        prodExp,
        '',
        `**Certifications:** ${profile.certifications.join(' · ')}`,
        `**Education:** ${education[0].degree}, ${education[0].institution} (${education[0].duration}, ${education[0].score}).`,
      ].join('\n'),
      ...rich,
    };
  }

  if (/\b(deploy|deployed|production)\b/.test(lower) && /\b(research|egress|aws|transit|chrome|architecture|that)\b/.test(lower)) {
    return {
      text: 'No — both architecture case studies (**Managed Regional Egress Architecture Using AWS Site-to-Site VPN** and **Centralized Browser Security & Governance Using Chrome Enterprise Core**) are documented strictly as **Research & Architecture — Not Deployed** studies, separate from Shibili’s production hands-on work.',
      ...resolveRichPayload({ query: 'research architecture', mode: 'chat', matchedSlugs: [] }),
    };
  }

  // Check for specific un-documented technologies requested directly
  const unsupportedMatch = lower.match(/\b(kubernetes|k8s|terraform|ansible|gcp|google cloud platform|crowdstrike|splunk|oracle apex|blockchain)\b/i);
  if (unsupportedMatch) {
    const topicLabel = unsupportedMatch[1].toLowerCase() === 'k8s' ? 'Kubernetes' : unsupportedMatch[1].replace(/\b\w/g, (c) => c.toUpperCase());
    return {
      text: `No — there is no documented evidence of **${topicLabel}** in Shibili’s public portfolio. His documented hands-on work focuses on FortiGate & Sophos firewalls, FortiAP/Sophos AP wireless consoles, Microsoft Azure & AWS infrastructure, M365/Entra ID/Intune/Defender, centralized Linux syslog, and PowerShell/Power Platform automation. Please contact him directly to discuss related or transferable experience.`,
      actions: resolveRichPayload({ query: 'contact projects', mode: 'chat', matchedSlugs: [] }).actions,
      richCards: [],
    };
  }

  // Honest "unavailable" guard when no strong topic match exists
  if (retrieval.topScore < 12) {
    return {
      text: `There is no documented evidence for **"${query}"** in Shibili’s public portfolio. His documented focus spans FortiGate & Sophos firewalls, FortiAP/Sophos AP wireless management, Microsoft Azure & AWS infrastructure, M365/Entra ID/Intune/Defender, centralized Linux syslog diagnostics, PowerShell/Power Platform automation, and two non-deployed architecture research studies. For anything unlisted, please reach out to him directly.`,
      actions: resolveRichPayload({ query: 'contact projects', mode: 'chat', matchedSlugs: [] }).actions,
      richCards: [],
    };
  }

  // Synthesize crisp bullet summary from top retrieved knowledge chunks
  const primaryChunks = retrieval.chunks
    .filter((c) => c.section !== 'profile' || retrieval.chunks.length === 1)
    .slice(0, 3);

  const lines = primaryChunks.map((chunk) => {
    const firstSentence = chunk.content.split('\n').slice(0, 2).join(' ');
    return `- **${chunk.title}** (*${chunk.scopeLabel}*): ${firstSentence}`;
  });

  return {
    text: `Here is what is documented in Shibili’s portfolio:\n\n${lines.join('\n')}`,
    ...rich,
  };
}
