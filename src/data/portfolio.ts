/**
 * Portfolio domain data contracts and grounded content.
 */

export type SocialPlatform = 'github' | 'linkedin' | 'email' | 'whatsapp' | 'x' | 'website';

export interface Profile {
  name: string;
  shortName: string;
  title: string;
  tagline: string;
  location: string;
  email: string;
  bio: string;
  certifications: string[];
}

export interface Project {
  slug: string;
  title: string;
  category: string;
  visualType: 'firewall' | 'logs' | 'm365' | 'automation';
  description: string;
  tags: string[];
  aliases: string[];
  githubUrl?: string;
  liveUrl?: string;
}

export interface ExperienceItem {
  period: string;
  role: string;
  organization: string;
  summary: string;
}

export interface SkillGroup {
  category: string;
  items: string[];
}

export interface SocialLink {
  name: string;
  url: string;
  label: SocialPlatform | (string & {});
  icon?: string;
}

export interface Certification {
  id: string;
  title: string;
  issuer: string;
  badge: string;
  badgeImage: string;
  badgeAlt: string;
  status: string;
  summary: string;
  verifyUrl?: string;
}

export interface Education {
  degree: string;
  institution: string;
  duration: string;
  score: string;
}

export const profile: Profile = {
  name: 'Mohammed Shibili Basheer',
  shortName: 'M. Shibili',
  title: 'Network Security Engineer',
  tagline: 'FortiGate & Sophos · Log Diagnostics · M365 · Automation',
  location: 'Dubai, UAE',
  email: 'shibili227@gmail.com',
  bio: 'I harden enterprise firewalls, trace deep network and endpoint logs, administer Microsoft 365 environments, and build Power Platform and Excel automation workflows.',
  certifications: [
    'Cisco Certified Network Associate (CCNA)',
    'Microsoft 365 Certified: Endpoint Administrator Associate (MD-102)',
    'Microsoft Certified: Azure Administrator Associate (AZ-104)',
  ],
};

export const projects: Project[] = [
  {
    slug: 'firewalls-vpn',
    title: 'FortiGate & Sophos',
    category: 'Network Defense',
    visualType: 'firewall',
    description:
      'Administered enterprise FortiGate and Sophos firewalls with HA failover, SD-WAN routing, VLAN segmentation, and SSL/IPsec VPN tunnels.',
    tags: ['FortiGate', 'Sophos', 'SD-WAN', 'High Availability', 'SSL / IPsec VPN'],
    aliases: ['fortigate', 'sophos', 'firewall', 'firewalls', 'vpn', 'ssl vpn', 'ipsec', 'sd-wan', 'ha', 'vlan', 'perimeter'],
  },
  {
    slug: 'log-diagnostics',
    title: 'Deep Log Tracing & Diagnostics',
    category: 'Log Analyzer',
    visualType: 'logs',
    description:
      'Centralized Linux Syslog streams and investigated packet drops and OS crashes with Wireshark and WinDbg.',
    tags: ['Deep Log Tracing', 'Linux Syslog', 'Wireshark', 'WinDbg', 'Diagnostics'],
    aliases: ['log', 'logs', 'log tracing', 'log analysis', 'syslog', 'linux syslog', 'wireshark', 'windbg', 'pcap', 'crash dump'],
  },
  {
    slug: 'm365-endpoint-admin',
    title: 'Microsoft 365 & Endpoint Admin',
    category: 'M365 Admin',
    visualType: 'm365',
    description:
      'Managed Entra ID identity, Exchange Online, Microsoft Intune compliance policies, Conditional Access, and Windows 365.',
    tags: ['Entra ID', 'Exchange Online', 'Intune', 'Windows 365', 'Conditional Access'],
    aliases: ['m365', 'microsoft 365', 'entra', 'entra id', 'exchange', 'exchange online', 'intune', 'windows 365', 'conditional access', 'endpoint', 'iam'],
  },
  {
    slug: 'power-platform-excel-automation',
    title: 'Power Platform & Excel Automation',
    category: 'Automation & Excel',
    visualType: 'automation',
    description:
      'Built automated ITSM flows, PowerShell utilities, and Excel Power Query pipelines with advanced operational formulas.',
    tags: ['Power Automate', 'Power Apps', 'PowerShell', 'Excel Power Query', 'Formulas'],
    aliases: ['power platform', 'power automate', 'power apps', 'powershell', 'excel', 'power query', 'formulas', 'automation', 'sharepoint', 'itsm'],
  },
];

export const experience: ExperienceItem[] = [
  {
    period: 'SEP 2024 – NOV 2026',
    role: 'Network Engineer',
    organization: 'Red Road Health Solutions',
    summary:
      'Managed network security and supported cloud infrastructure, operational monitoring, and endpoint administration.',
  },
  {
    period: 'JUL – NOV 2023',
    role: 'Network Engineer Trainee',
    organization: 'Emigo Network Experts',
    summary:
      'Worked with Cisco routing and switching, firewalls, and Microsoft cloud administration.',
  },
];

export const skills: SkillGroup[] = [
  {
    category: 'Network & Firewalls',
    items: [
      'FortiGate & Sophos',
      'SD-WAN & HA Failover',
      'SSL / IPsec VPN',
      'VLAN Segmentation',
      'Cisco Routing & Switching',
    ],
  },
  {
    category: 'Log Analysis & Tracing',
    items: [
      'Deep Log Tracing',
      'Linux Syslog',
      'Wireshark',
      'WinDbg',
      'Packet Inspection',
      'Incident Diagnostics',
    ],
  },
  {
    category: 'M365 & Workplace Admin',
    items: [
      'Microsoft Entra ID',
      'Exchange Online',
      'Microsoft Intune',
      'Windows 365',
      'Conditional Access',
      'Active Directory',
    ],
  },
  {
    category: 'Power Platform & Scripting',
    items: [
      'Power Automate',
      'Power Apps',
      'PowerShell',
      'Teams Adaptive Cards',
      'SharePoint Online',
      'Python',
    ],
  },
  {
    category: 'Excel & Reporting',
    items: [
      'Excel Power Query',
      'Advanced Formulas',
      'Automated Reports',
      'Inventory Modeling',
      'Compliance Tracking',
      'SOP Documentation',
    ],
  },
];

export const socials: SocialLink[] = [
  {
    name: 'LinkedIn',
    url: 'https://www.linkedin.com/in/mohammedxshibili',
    label: 'linkedin',
  },
  {
    name: 'GitHub',
    url: 'https://github.com/mohammedshibili',
    label: 'github',
  },
  {
    name: 'Email',
    url: 'mailto:shibili227@gmail.com',
    label: 'email',
  },
  {
    name: 'WhatsApp',
    url: 'https://wa.me/+918606697810',
    label: 'whatsapp',
  },
];

export const certifications: Certification[] = [
  {
    id: 'ccna',
    title: 'Cisco Certified Network Associate (CCNA)',
    issuer: 'Cisco',
    badge: 'CCNA',
    badgeImage: '/badges/ccna.svg',
    badgeAlt: 'Cisco CCNA certification badge',
    status: 'Earned credential',
    summary:
      'Validates enterprise routing, switching, VLAN segmentation, IPsec/VPN connectivity, and foundational network security operations.',
  },
  {
    id: 'md-102',
    title: 'Microsoft 365 Certified: Endpoint Administrator Associate (MD-102)',
    issuer: 'Microsoft',
    badge: 'MD-102 / M365',
    badgeImage: '/badges/md-102.svg',
    badgeAlt: 'Microsoft 365 Endpoint Administrator Associate certification badge',
    status: 'Earned credential',
    summary:
      'Demonstrates Microsoft Intune device enrollment, compliance policies, Conditional Access enforcement, and Windows 365 endpoint security.',
  },
  {
    id: 'az-104',
    title: 'Microsoft Certified: Azure Administrator Associate (AZ-104)',
    issuer: 'Microsoft',
    badge: 'AZ-104 / Azure',
    badgeImage: '/badges/az-104.svg',
    badgeAlt: 'Microsoft Azure Administrator Associate certification badge',
    status: 'Earned credential',
    summary:
      'Covers Azure virtual networks, NSGs, compute governance, Microsoft Entra ID administration, and cloud infrastructure operations.',
  },
];

export const education: Education[] = [
  {
    degree: 'Bachelor of Technology in Information Technology',
    institution: 'APJ Abdul Kalam Technological University',
    duration: 'July 2019 – December 2023',
    score: 'CGPA: 7.0 / 10.0',
  },
];
