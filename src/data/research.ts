/**
 * Centralized, scalable research & architecture case studies.
 * Add future non-deployed architecture studies to `researchCaseStudies` below.
 * Kept strictly separate from the Projects carousel and the six-chapter About showcase.
 */

export interface ResearchReference {
  label: string;
  url: string;
}

export interface ResearchDiagramNode {
  id: string;
  label: string;
  sublabel: string;
  accent?: boolean;
}

export interface ResearchCostBreakdown {
  summary: string;
  lineItems: string[];
  disclaimer: string;
}

export interface ResearchCaseStudy {
  slug: string;
  number: string;
  title: string;
  shortTitle: string;
  classification: 'Research & Architecture — Not Deployed';
  domain: string;
  executiveOverview: string;
  problemStatement: string[];
  proposedArchitecture: string[];
  diagramType: 'aws-egress' | 'chrome-governance';
  diagramCaption: string;
  diagramNodes: ResearchDiagramNode[];
  securityConsiderations: string[];
  technologyStack: string[];
  estimatedCosts: ResearchCostBreakdown;
  expectedBenefits: string[];
  references: ResearchReference[];
}

export const researchCaseStudies: ResearchCaseStudy[] = [
  {
    slug: 'managed-regional-egress-aws-vpn',
    number: '01',
    title: 'Managed Regional Egress Architecture Using AWS Site-to-Site VPN',
    shortTitle: 'AWS Managed Regional Egress',
    classification: 'Research & Architecture — Not Deployed',
    domain: 'Hybrid Cloud Networking & Egress Architecture',
    executiveOverview:
      'Architecture study evaluating a clientless, centrally routed internet egress path for authorized business traffic: steering approved destinations from an on-premises firewall across dual IPsec tunnels into an AWS Transit Gateway, through a dedicated Egress VPC, and out via a public NAT Gateway with a fixed Elastic IP and Internet Gateway.',
    problemStatement: [
      'Third-party commercial endpoint VPN clients introduce per-seat licensing expense, endpoint agent maintenance overhead, OS compatibility edge cases, and fragmented audit trails.',
      'Full-tunnel commercial VPNs also unnecessarily backhaul general browsing traffic, whereas ad-hoc split tunnels become brittle without centralized network-layer enforcement.',
      'Goal: design a policy-routed AWS egress architecture where endpoints require no per-device commercial VPN client while outbound partner/regional access remains deterministic and auditable.',
    ],
    proposedArchitecture: [
      'Traffic Flow (Transit Gateway Model): On-premises firewall → dual IPsec Site-to-Site VPN tunnels → AWS Transit Gateway → Dedicated Egress VPC → Public NAT Gateway (Elastic IP) → Internet Gateway (explicitly using Transit Gateway rather than attempting to route a Virtual Private Gateway directly to a NAT Gateway).',
      'Selective Policy-Based Routing (PBR): The on-premises firewall steers only authorized business destination CIDRs or SaaS/regional targets over the redundant IPsec VPN tunnels; general internet traffic breaks out cleanly via the local ISP.',
      'Dedicated Egress VPC & Route Isolation: Isolated Transit Gateway route tables associate the VPN attachment with the Egress VPC attachment (0.0.0.0/0 toward Egress VPC) while separating return public-subnet routes (0.0.0.0/0 → Internet Gateway) and Transit Gateway subnet routes (0.0.0.0/0 → NAT Gateway).',
      'DNS & Telemetry Alignment: Align internal/conditional DNS forwarding with firewall PBR destination prefixes and enable AWS VPC Flow Logs in the Egress VPC alongside perimeter firewall session logs.',
    ],
    diagramType: 'aws-egress',
    diagramCaption:
      'Illustrative Transit Gateway centralized egress path (not deployed production infrastructure).',
    diagramNodes: [
      { id: 'fw', label: 'On-Prem Firewall', sublabel: 'Selective PBR Rules' },
      { id: 'vpn', label: 'Dual IPsec Tunnels', sublabel: 'AWS Site-to-Site VPN' },
      { id: 'tgw', label: 'AWS Transit Gateway', sublabel: 'Hub Routing & Isolation', accent: true },
      { id: 'nat', label: 'Egress VPC + NAT GW', sublabel: 'Single Elastic IP / Flow Logs', accent: true },
      { id: 'igw', label: 'Internet Gateway', sublabel: 'Authorized Destinations' },
    ],
    securityConsiderations: [
      'Zero EC2 proxy patching surface: relying on managed AWS Site-to-Site VPN, Transit Gateway, and NAT Gateway avoids maintaining self-hosted proxy instances.',
      'Fail-closed egress scope: selective PBR + Transit Gateway route-table isolation prevents unauthorized internal subnets from transitively reaching unapproved destinations.',
      'Egress identity pinning: outbound traffic shares a static Elastic IP allocation, simplifying IP allowlisting on destination services while correlating Egress VPC Flow Logs back to on-premises firewall rule hits.',
      'DNS split-horizon caution: ensure DNS resolution matches policy-routed CIDRs so authorized destinations do not bypass PBR due to CDN IP drift.',
    ],
    technologyStack: [
      'AWS Site-to-Site VPN (Dual Tunnels)',
      'AWS Transit Gateway',
      'Dedicated Egress VPC',
      'Public NAT Gateway & Elastic IP',
      'Internet Gateway (IGW)',
      'Firewall Selective PBR',
      'AWS VPC Flow Logs',
    ],
    estimatedCosts: {
      summary:
        'Illustrative baseline estimate of ~$153.30/month (fixed hourly primitives in an illustrative single-region single-AZ baseline).',
      lineItems: [
        'AWS Site-to-Site VPN Connection: 1 connection (2 redundant IPsec tunnels) × 730 hours (~$36.50/month at $0.05/hr).',
        'AWS Transit Gateway Attachments: 2 attachments (VPN + Egress VPC) × 730 hours (~$73.00/month at $0.05/hr per attachment).',
        'NAT Gateway + Public IPv4 / EIP baseline: 1 zonal NAT Gateway × 730 hours (~$32.85/month at $0.045/hr) plus 3 idle/active public IPv4 charges (~$10.95/month at $0.005/hr each).',
      ],
      disclaimer:
        'Estimated reference pricing only (US East Ohio baseline rates checked against public AWS pricing pages); excludes variable per-GB NAT/Transit Gateway data processing, outbound data transfer tiers, CloudWatch/S3 log storage, Multi-AZ NAT redundancy, and taxes. No realized cost savings are claimed.',
    },
    expectedBenefits: [
      'Expected removal of third-party commercial VPN client software and per-user client licensing overhead for scoped regional access.',
      'Expected deterministic single public Elastic IP identity backed by dual IPsec tunnel redundancy at the AWS VPN endpoint.',
      'Expected network-level visibility through AWS VPC Flow Logs correlated with on-premises firewall policies.',
      'Proposed cleanly separated control and data plane with zero self-managed EC2 proxy servers.',
    ],
    references: [
      {
        label: 'AWS Whitepaper: Centralized Egress to Internet',
        url: 'https://docs.aws.amazon.com/whitepapers/latest/building-scalable-secure-multi-vpc-network-infrastructure/centralized-egress-to-internet.html',
      },
      {
        label: 'AWS Site-to-Site VPN Documentation',
        url: 'https://docs.aws.amazon.com/vpn/latest/s2svpn/VPC_VPN.html',
      },
      {
        label: 'AWS Transit Gateway Pricing',
        url: 'https://aws.amazon.com/transit-gateway/pricing/',
      },
      {
        label: 'AWS VPC & NAT Gateway Pricing',
        url: 'https://aws.amazon.com/vpc/pricing/',
      },
    ],
  },
  {
    slug: 'centralized-browser-governance-chrome-enterprise-core',
    number: '02',
    title: 'Centralized Browser Security & Governance Using Chrome Enterprise Core',
    shortTitle: 'Chrome Enterprise Core Governance',
    classification: 'Research & Architecture — Not Deployed',
    domain: 'Endpoint Browser Security & Cloud MDM Policy',
    executiveOverview:
      'Architecture study evaluating zero-cost Chrome Enterprise Core cloud enrollment orchestrated via Microsoft Intune and Google Admin Console Organizational Units (OUs) to govern browser extensions, Safe Browsing levels, download protections, URL controls, profile separation, and patch telemetry.',
    problemStatement: [
      'Unmanaged endpoints frequently accumulate high-privilege or stale browser extensions, inconsistent Safe Browsing defaults, and blurred personal/corporate Google Chrome profile sign-ins.',
      'Manually auditing browser versions or pushing static ad-hoc registry keys makes per-department exception handling and centralized reporting cumbersome.',
      'Goal: evaluate a zero-additional-license baseline architecture using Chrome Enterprise Core + Microsoft Intune Settings Catalog, while benchmarking when Chrome Enterprise Premium is warranted.',
    ],
    proposedArchitecture: [
      'Cloud Enrollment via Intune: Generate OU-scoped cloud management enrollment tokens inside Google Admin Console and deploy them silently to Windows endpoints using Microsoft Intune Settings Catalog (Google > Google Chrome > The enrollment token of cloud policy on desktop).',
      'Organizational-Unit (OU) Policy Hierarchy: Map enrolled browsers into structured OUs in Google Admin Console so baseline security rules apply tenant-wide while security/exception OUs receive targeted overrides.',
      'Extension & URL Controls: Enforce mandatory ExtensionInstallBlocklist (* default-deny) paired with explicit ExtensionInstallAllowList / ExtensionInstallForceList and granular ExtensionSettings runtime permission restrictions, alongside URL allow/block lists.',
      'Download, Safe Browsing & Profile Governance: Lock SafeBrowsingProtectionLevel to Standard or Enhanced Protection, restrict dangerous downloads, govern primary browser profile sign-in cleanly apart from SaaS web authentication, and monitor browser versions/extension posture in Google Admin reports.',
    ],
    diagramType: 'chrome-governance',
    diagramCaption:
      'Illustrative Intune-to-Chrome Enterprise Core cloud governance architecture (not deployed production environment).',
    diagramNodes: [
      { id: 'intune', label: 'Microsoft Intune', sublabel: 'Settings Catalog Token Push' },
      { id: 'gac', label: 'Google Admin Console', sublabel: 'Chrome Enterprise Core · OUs', accent: true },
      { id: 'ext', label: 'Extensions & URLs', sublabel: 'Blocklist / AllowList / Settings', accent: true },
      { id: 'safe', label: 'Safe Browsing & DL', sublabel: 'Mandatory Security Posture' },
      { id: 'rep', label: 'Lifecycle Telemetry', sublabel: 'Versions & Extension Risk' },
    ],
    securityConsiderations: [
      'Clear identity boundary: primary Chrome browser profile sign-in controls should be designed separately from SSO/Entra web-session authentication so work SaaS access stays predictable.',
      'Platform update differences: automated browser update policies behave differently across Windows (Google Update), macOS, and Linux endpoints—requiring OS-aware validation before rollout.',
      'Extension least privilege: use ExtensionSettings to limit host/cookie permissions even on explicitly allowed extensions, reducing supply-chain blast radius.',
      'Scope distinction: Chrome Enterprise Core handles configuration, reporting, and Safe Browsing; context-aware zero-trust access and deep DLP require Chrome Enterprise Premium.',
    ],
    technologyStack: [
      'Chrome Enterprise Core',
      'Google Admin Console (OUs)',
      'Microsoft Intune Settings Catalog',
      'Cloud Enrollment Tokens',
      'ExtensionSettings / AllowList',
      'SafeBrowsingProtectionLevel',
      'Chrome Cloud Reporting',
    ],
    estimatedCosts: {
      summary:
        '$0 additional license fee for Chrome Enterprise Core baseline cloud management and reporting.',
      lineItems: [
        'Chrome Enterprise Core: $0 per managed browser/user (includes cloud enrollment, OU policy management, extension inventory, crash/version reporting, and Safe Browsing policy enforcement).',
        'Chrome Enterprise Premium (Optional evaluation path): Per-user commercial add-on for custom DLP rules, malware deep-scan sandboxing, and context-aware access.',
      ],
      disclaimer:
        'Baseline MDM tooling (Microsoft Intune licenses) and internal IT administration overhead are assumed existing and excluded from Chrome Enterprise Core license calculations. Non-deployed architecture evaluation only.',
    },
    expectedBenefits: [
      'Expected centralized inventory of installed browser extensions, permission scopes, and Chrome patch compliance across enrolled endpoints.',
      'Proposed low-friction deployment via existing Microsoft Intune device configuration profiles without custom MSI wrappers.',
      'Expected enforcement of uniform Safe Browsing, download warning bypass blocks, and OU-segmented exceptions.',
      'Clean future upgrade path to Chrome Enterprise Premium if formal enterprise DLP becomes required.',
    ],
    references: [
      {
        label: 'Chrome Enterprise Core Overview',
        url: 'https://chromeenterprise.google/products/chrome-enterprise-core/',
      },
      {
        label: 'Deploy Chrome Cloud Management via Microsoft Intune',
        url: 'https://support.google.com/chrome/a/answer/12115474',
      },
      {
        label: 'Manage Chrome Browser Extensions & Policies',
        url: 'https://support.google.com/chrome/a/answer/9838774',
      },
      {
        label: 'Chrome Enterprise Security & Edition Pricing',
        url: 'https://chromeenterprise.google/pricing/',
      },
    ],
  },
];
