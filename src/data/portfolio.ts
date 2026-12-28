/**
 * Portfolio domain data contracts and approved public content.
 * Strictly excludes raw notes, private infrastructure identifiers, credential numbers,
 * Microsoft Sentinel, IPCS Global, and AWS Squid proxy material.
 */

export type SocialPlatform = 'github' | 'linkedin' | 'email' | 'whatsapp' | 'x' | 'website';

export type ProjectClassification = 'Hands-on Experience' | 'Research & Architecture · Not deployed';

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

export interface ProjectDetailSection {
  heading: string;
  bullets: string[];
  note?: string;
}

export interface ProjectReference {
  label: string;
  url: string;
}

export interface ProjectCaseStudy {
  problem: string;
  architecture: string[];
  expectedBenefits: string[];
  estimatedCost: string;
  diagramType: 'aws-egress' | 'chrome-governance';
}

export interface Project {
  slug: string;
  title: string;
  category: string;
  classification: ProjectClassification;
  visualType:
    | 'firewall'
    | 'wireless'
    | 'multicloud'
    | 'logs'
    | 'm365'
    | 'endpoint'
    | 'automation'
    | 'aws-egress'
    | 'chrome-governance';
  description: string;
  detailSections?: ProjectDetailSection[];
  caseStudy?: ProjectCaseStudy;
  references?: ProjectReference[];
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
  title: 'Cloud & Network Security Engineer',
  tagline: '',
  location: 'Dubai, UAE',
  email: 'shibili227@gmail.com',
  bio: 'I harden FortiGate and Sophos firewalls, manage multi-cloud Azure and AWS workloads, administer Microsoft 365, Entra ID, and Intune, operate centralized Linux syslog telemetry, and automate recurring IT workflows.',
  certifications: [
    'Cisco Certified Network Associate (CCNA)',
    'Microsoft 365 Certified: Endpoint Administrator Associate (MD-102)',
    'Microsoft Certified: Azure Administrator Associate (AZ-104)',
  ],
};

export const projects: Project[] = [
  {
    slug: 'firewalls-vpn',
    title: 'FortiGate & Sophos Firewalls',
    category: 'Network Security',
    classification: 'Hands-on Experience',
    visualType: 'firewall',
    description:
      'Administered FortiGate and Sophos firewalls across segmentation, SD-WAN routing, SSL/IPsec VPNs, proxy web policies, and automated governance.',
    detailSections: [
      {
        heading: 'Perimeter Policy, SD-WAN & VPNs',
        bullets: [
          'Interface configuration, network segmentation, UTM and security profiles, and reusable profile groups across FortiGate and Sophos appliances.',
          'SD-WAN performance-based routing, failover, load balancing, bandwidth analysis, and traffic shaping.',
          'SSL and IPsec VPN connectivity, proxy-based web filtering policies, firewall log investigation, and remediation.',
        ],
      },
      {
        heading: 'Operations & FortiGate Automation',
        bullets: [
          'Daily security monitoring, firmware review, controlled upgrades, change tracking, and certificate validity checks.',
          'FortiGate Automation Stitches configured for scheduled configuration backups, operational reports, and unauthorized-login alerts.',
        ],
      },
    ],
    tags: ['FortiGate', 'Sophos', 'SD-WAN', 'SSL / IPsec VPN', 'Automation Stitches'],
    aliases: [
      'fortigate',
      'sophos',
      'firewall',
      'firewalls',
      'vpn',
      'ssl vpn',
      'ipsec',
      'sd-wan',
      'utm',
      'vlan',
      'segmentation',
      'traffic shaping',
      'automation stitches',
      'perimeter',
    ],
  },
  {
    slug: 'wireless-centralized-management',
    title: 'Wireless & Centralized Management',
    category: 'Wireless & Cloud Consoles',
    classification: 'Hands-on Experience',
    visualType: 'wireless',
    description:
      'Operated FortiAP and Sophos AP wireless deployments across tunnel, bridge, and mesh modes using vendor cloud management and FortiClient EMS.',
    detailSections: [
      {
        heading: 'Access Point Topologies',
        bullets: [
          'Managed FortiAP and Sophos AP wireless networks across tunnel, bridge, and mesh deployment modes.',
          'Aligned SSID segmentation and radio profiles with upstream firewall security zones.',
        ],
      },
      {
        heading: 'Vendor Management Platforms',
        bullets: [
          'FortiCloud and FortiEdge Cloud (Fortinet cloud provisioning, monitoring, and firmware lifecycle), plus FortiClient EMS for Fortinet endpoint fabric policies.',
          'Sophos Central / Sophos cloud management for Sophos AP and firewall fleet oversight, keeping vendor-specific capabilities distinct.',
        ],
      },
    ],
    tags: ['FortiAP', 'Sophos AP', 'FortiCloud', 'FortiEdge Cloud', 'FortiClient EMS', 'Sophos Cloud'],
    aliases: [
      'wireless',
      'wifi',
      'wi-fi',
      'fortiap',
      'sophos ap',
      'forticloud',
      'fortiedge',
      'fortiedge cloud',
      'forticlient',
      'ems',
      'forticlient ems',
      'sophos cloud',
      'sophos central',
      'tunnel',
      'bridge',
      'mesh',
    ],
  },
  {
    slug: 'multi-cloud-infrastructure',
    title: 'Multi-Cloud Infrastructure & Security',
    category: 'Azure & AWS',
    classification: 'Hands-on Experience',
    visualType: 'multicloud',
    description:
      'Managed Azure and AWS infrastructure across India and the eastern US, covering virtual networking, site-to-site IPsec VPNs, cloud VDI, and flow logging.',
    detailSections: [
      {
        heading: 'Microsoft Azure Operations (India & Eastern US)',
        bullets: [
          'Virtual Machines, Virtual Networks (VNets), Network Security Groups (NSGs), NAT Gateway, IPsec site-to-site VPNs, Azure Files, Blob Storage, and Log Analytics.',
          'Virtual Desktop Infrastructure: Azure Virtual Desktop (AVD) host pools, FSLogix profile containers, Windows 365 Enterprise and Frontline Cloud PCs, and Azure Network Connections.',
        ],
      },
      {
        heading: 'Amazon Web Services Operations (India & Eastern US)',
        bullets: [
          'VPC design and routing tables, site-to-site VPN tunnels, Security Groups, Network ACLs (NACLs), and VPC Flow Logs.',
          'Compute and end-user computing via Amazon EC2, Amazon WorkSpaces, and AWS Directory Service.',
        ],
      },
    ],
    tags: ['Azure VNet / NSG', 'AVD & Windows 365', 'FSLogix', 'AWS VPC & EC2', 'WorkSpaces', 'Log Analytics'],
    aliases: [
      'cloud',
      'multi-cloud',
      'azure',
      'aws',
      'vnet',
      'nsg',
      'nat gateway',
      'azure files',
      'blob storage',
      'log analytics',
      'avd',
      'fslogix',
      'windows 365',
      'azure network connections',
      'vpc',
      'route tables',
      'nacl',
      'vpc flow logs',
      'ec2',
      'workspaces',
      'directory service',
      'india',
      'eastern us',
    ],
  },
  {
    slug: 'm365-endpoint-admin',
    title: 'Microsoft 365 & Identity',
    category: 'M365 & Entra ID',
    classification: 'Hands-on Experience',
    visualType: 'm365',
    description:
      'Administered Microsoft 365 lifecycle, Entra ID Conditional Access, SSO, BitLocker/LAPS recovery, and Exchange Online transport governance.',
    detailSections: [
      {
        heading: 'Microsoft 365 & Entra ID',
        bullets: [
          'User lifecycle provisioning, group governance, license allocation, service health tracking, organization settings, and custom domain administration.',
          'Entra ID Conditional Access, MFA enforcement, OAuth governance, app registrations, enterprise apps/SSO, RBAC, SSPR, authentication methods, BitLocker recovery keys, LAPS, and identity risk monitoring.',
        ],
      },
      {
        heading: 'Exchange Online',
        bullets: [
          'Mailbox access delegation, distribution lists, mail-enabled security groups, message trace investigations, mail flow transport rules, and accepted/remote domains.',
        ],
      },
    ],
    tags: ['Microsoft 365', 'Entra ID', 'Conditional Access', 'MFA / SSO', 'Exchange Online', 'BitLocker & LAPS'],
    aliases: [
      'm365',
      'microsoft 365',
      'identity',
      'entra',
      'entra id',
      'conditional access',
      'mfa',
      'oauth',
      'sso',
      'rbac',
      'sspr',
      'bitlocker',
      'laps',
      'exchange',
      'exchange online',
      'message trace',
      'transport rules',
      'iam',
    ],
  },
  {
    slug: 'endpoint-security-mdm',
    title: 'Endpoint Security & Device Management',
    category: 'Endpoint & MDM',
    classification: 'Hands-on Experience',
    visualType: 'endpoint',
    description:
      'Managed Defender for Endpoint policies, host firewalls, and Intune/Autopilot rollouts, alongside structured PoC evaluations across five third-party tools.',
    detailSections: [
      {
        heading: 'Endpoint Security & Microsoft Intune',
        bullets: [
          'Endpoint security administration with Microsoft Defender for Endpoint, web and application controls, scan orchestration, host firewalls, and external-device controls.',
          'Microsoft Intune policy, application, and script deployment backed by test validation and pilot rollouts; Windows Autopilot provisioning, hardware hash imports, and Device Enrollment Manager (DEM) accounts.',
        ],
      },
      {
        heading: 'Evaluation / PoC Experience (Non-Production)',
        bullets: [
          'Evaluated Kaspersky, SentinelOne, Bitdefender, SOTI MobiControl, and Scalefusion in structured Proof-of-Concept testing rather than production administration.',
        ],
        note: 'Employer endpoint vendor details are kept neutral.',
      },
    ],
    tags: ['Defender for Endpoint', 'Microsoft Intune', 'Windows Autopilot', 'Host Firewalls', 'MDM PoCs'],
    aliases: [
      'endpoint',
      'mdm',
      'defender',
      'defender for endpoint',
      'intune',
      'autopilot',
      'windows autopilot',
      'hardware hashes',
      'dem',
      'host firewall',
      'external device',
      'kaspersky',
      'sentinelone',
      'bitdefender',
      'soti',
      'mobicontrol',
      'scalefusion',
      'poc',
      'evaluation',
    ],
  },
  {
    slug: 'log-diagnostics',
    title: 'Linux & Log Diagnostics',
    category: 'Log Diagnostics',
    classification: 'Hands-on Experience',
    visualType: 'logs',
    description:
      'Deployed and hardened centralized Linux syslog collectors with ingestion validation, logrotate retention, IP allowlisting, Wireshark, and WinDbg analysis.',
    detailSections: [
      {
        heading: 'Centralized Linux Syslog',
        bullets: [
          'Centralized Linux syslog collector deployment and host hardening.',
          'Collector health monitoring, log ingestion validation, logrotate retention policies, source IP allowlisting, and pipeline troubleshooting.',
        ],
      },
      {
        heading: 'Packet & Crash Investigation',
        bullets: [
          'Deep network trace inspection using Wireshark and OS crash-dump triage using WinDbg.',
        ],
      },
    ],
    tags: ['Linux Syslog', 'Syslog Hardening', 'logrotate', 'IP Allowlisting', 'Wireshark', 'WinDbg'],
    aliases: [
      'linux',
      'log',
      'logs',
      'log tracing',
      'log analysis',
      'syslog',
      'linux syslog',
      'logrotate',
      'allowlisting',
      'ingestion',
      'wireshark',
      'windbg',
      'pcap',
      'crash dump',
    ],
  },
  {
    slug: 'power-platform-excel-automation',
    title: 'IT Automation & Productivity',
    category: 'Automation & Power Platform',
    classification: 'Hands-on Experience',
    visualType: 'automation',
    description:
      'Built Power Apps (Vibe), Power Automate flows, and scheduled PowerShell utilities connecting Teams, Outlook, SharePoint, Excel, and PowerPoint workflows.',
    detailSections: [
      {
        heading: 'Microsoft 365 & Power Platform Workflows',
        bullets: [
          'Built Power Apps (Vibe) utilities, Power Automate flows, and Microsoft Teams / Outlook automations connected to SharePoint.',
          'Automated operational reporting, Power Query pipelines, and structured tracking workbooks across Excel and PowerPoint.',
        ],
      },
      {
        heading: 'Windows Scripting & Task Orchestration',
        bullets: [
          'Authored PowerShell scripts with batch wrappers executed via Windows Task Scheduler.',
          'Implemented structured execution logging and scheduled run-health monitoring.',
        ],
      },
    ],
    tags: ['Power Apps (Vibe)', 'Power Automate', 'PowerShell', 'Task Scheduler', 'SharePoint', 'Excel'],
    aliases: [
      'automation',
      'power platform',
      'power automate',
      'power apps',
      'vibe',
      'powershell',
      'batch',
      'task scheduler',
      'teams',
      'outlook',
      'sharepoint',
      'excel',
      'power query',
      'powerpoint',
      'structured logs',
    ],
  },
  {
    slug: 'aws-managed-regional-egress',
    title: 'Managed Regional Egress on AWS',
    category: 'Cloud Network Architecture',
    classification: 'Research & Architecture · Not deployed',
    visualType: 'aws-egress',
    description:
      'Researched a centralized AWS Transit Gateway egress design using selective on-prem firewall PBR over IPsec VPN to avoid per-client VPN overhead.',
    caseStudy: {
      problem:
        'Reduce commercial endpoint VPN client and per-user licensing overhead while centralizing authorized regional business access under auditable perimeter egress policies.',
      architecture: [
        'Illustrative path: On-premises firewall → IPsec Site-to-Site VPN → AWS Transit Gateway → Dedicated Egress VPC → Public NAT Gateway / EIP → Internet Gateway.',
        'Selective Policy-Based Routing (PBR) steers only authorized business destinations across the IPsec tunnel while general internet traffic remains on the local ISP.',
        'Correlates DNS resolution behavior, on-premises firewall policies, and AWS VPC Flow Logs—requiring no self-managed EC2 proxy instances or endpoint VPN clients in the proposed design.',
      ],
      expectedBenefits: [
        'Anticipated reduction of commercial endpoint VPN client overhead for targeted regional egress destinations (research design — not deployed).',
        'Anticipated single managed static public IPv4 egress identity via NAT Gateway / EIP with centralized VPC Flow Log visibility.',
        'Anticipated lower maintenance burden by using managed AWS networking primitives instead of EC2 proxy patching.',
      ],
      estimatedCost:
        'Estimated fixed baseline of $153.30/month for an illustrative Ohio deployment (1 IPsec Site-to-Site VPN connection, 2 Transit Gateway attachments, 1 zonal NAT Gateway, 3 public IPv4 addresses, 730 hours). Excludes data transfer/processing charges, log storage, multi-AZ redundancy, and taxes; no realized savings claimed.',
      diagramType: 'aws-egress',
    },
    references: [
      {
        label: 'AWS VPC NAT Gateway Basics',
        url: 'https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-basics.html',
      },
      {
        label: 'AWS Site-to-Site VPN Pricing',
        url: 'https://aws.amazon.com/vpn/pricing/',
      },
      {
        label: 'AWS Transit Gateway Pricing',
        url: 'https://aws.amazon.com/transit-gateway/pricing/',
      },
      {
        label: 'AWS VPC Pricing',
        url: 'https://aws.amazon.com/vpc/pricing/',
      },
    ],
    tags: ['AWS Transit Gateway', 'IPsec Site-to-Site', 'Selective PBR', 'NAT Gateway', 'VPC Flow Logs'],
    aliases: [
      'research',
      'architecture',
      'case study',
      'aws egress',
      'regional egress',
      'transit gateway',
      'tgw',
      'egress vpc',
      'pbr',
      'policy based routing',
      'nat gateway',
      'ohio',
      '153.30',
      'not deployed',
    ],
  },
  {
    slug: 'centralized-browser-governance',
    title: 'Centralized Browser Security & Governance',
    category: 'Browser Governance Architecture',
    classification: 'Research & Architecture · Not deployed',
    visualType: 'chrome-governance',
    description:
      'Researched Chrome Enterprise Core cloud enrollment via Intune for OU-based extension risk governance, URL controls, updates, and cloud reporting.',
    caseStudy: {
      problem:
        'Establish consistent browser extension governance, URL controls, update compliance visibility, and managed profile hygiene across enterprise endpoints without heavy custom wrappers.',
      architecture: [
        'Deploy Chrome Enterprise Core enrollment tokens via Microsoft Intune MDM so browsers bind cleanly to cloud Organizational Units (OUs).',
        'Enforce OU-based extension risk controls, URL allow/block policies, managed browser profile sign-in restrictions, and cloud telemetry reporting.',
        'Explicitly separate primary Chrome browser profile sign-in controls from web-session authentication, noting that cloud update controls vary by OS platform.',
      ],
      expectedBenefits: [
        'Anticipated centralized inventory of installed browser extensions, versions, and risk posture across enrolled endpoints (research design — not deployed).',
        'Anticipated clean separation between managed corporate browser profiles and web application authentication flows.',
        'Direct upgrade path to Chrome Enterprise Premium if deeper DLP or context-aware access is later warranted.',
      ],
      estimatedCost:
        '$0 additional Core license cost for baseline Chrome Enterprise Core cloud management (existing MDM/Intune licensing and IT support costs remain separate). Chrome Enterprise Premium is licensed separately for advanced DLP and context-aware access.',
      diagramType: 'chrome-governance',
    },
    references: [
      {
        label: 'Chrome Enterprise Core Product Overview',
        url: 'https://chromeenterprise.google/products/chrome-enterprise-core/',
      },
      {
        label: 'Deploy Chrome Cloud Management via Intune',
        url: 'https://support.google.com/chrome/a/answer/12115474',
      },
      {
        label: 'Chrome Browser Cloud Update Management',
        url: 'https://support.google.com/chrome/a/answer/9838774',
      },
      {
        label: 'Chrome Enterprise Pricing',
        url: 'https://chromeenterprise.google/pricing/',
      },
    ],
    tags: ['Chrome Enterprise Core', 'Microsoft Intune', 'OU Policies', 'Extension Governance', 'Cloud Reporting'],
    aliases: [
      'research',
      'architecture',
      'case study',
      'chrome',
      'chrome enterprise',
      'chrome enterprise core',
      'browser',
      'browser security',
      'extension governance',
      'ou policy',
      'managed profile',
      'not deployed',
    ],
  },
];

export const experience: ExperienceItem[] = [
  {
    period: 'SEP 2024 – NOV 2026',
    role: 'Network Engineer',
    organization: 'Red Road Health Solutions',
    summary:
      'Administered FortiGate and Sophos firewalls, SD-WAN/VPNs, wireless consoles, Azure and AWS infrastructure across India and the eastern US, M365/Entra ID/Intune/Defender, centralized Linux syslog, and Power Platform/PowerShell automation.',
  },
  {
    period: 'JUL – NOV 2023',
    role: 'Network Engineer Trainee',
    organization: 'Emigo Network Experts',
    summary:
      'Worked with Cisco routing and switching, firewall fundamentals, and Microsoft cloud administration.',
  },
];

export const skills: SkillGroup[] = [
  {
    category: 'Network & Wireless',
    items: [
      'FortiGate & Sophos',
      'SD-WAN & Traffic Shaping',
      'SSL / IPsec VPN',
      'FortiAP & Sophos AP',
      'FortiCloud / FortiEdge Cloud',
      'FortiClient EMS',
    ],
  },
  {
    category: 'Multi-Cloud (Azure & AWS)',
    items: [
      'Azure VNet, NSG & NAT GW',
      'AVD & FSLogix',
      'Windows 365 & ANC',
      'Azure Files & Blob',
      'AWS VPC, EC2 & NACLs',
      'WorkSpaces & Flow Logs',
    ],
  },
  {
    category: 'M365, Identity & Endpoint',
    items: [
      'Entra ID & Conditional Access',
      'MFA, OAuth, SSO & RBAC',
      'BitLocker Recovery & LAPS',
      'Exchange Online',
      'Defender for Endpoint',
      'Microsoft Intune & Autopilot',
    ],
  },
  {
    category: 'Linux & Log Diagnostics',
    items: [
      'Centralized Linux Syslog',
      'Syslog Hardening',
      'logrotate & IP Allowlisting',
      'Ingestion Validation',
      'Wireshark',
      'WinDbg',
    ],
  },
  {
    category: 'Automation & Productivity',
    items: [
      'Power Apps (Vibe)',
      'Power Automate',
      'PowerShell & Batch',
      'Windows Task Scheduler',
      'SharePoint, Teams & Outlook',
      'Excel & PowerPoint',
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
