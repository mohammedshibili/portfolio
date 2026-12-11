/**
 * Portfolio domain data contracts and content.
 */

export type SocialPlatform = 'github' | 'linkedin' | 'email' | 'whatsapp' | 'x' | 'website';

export interface Profile {
  name: string;
  title: string;
  location: string;
  email: string;
  bio: string;
  certifications: string[];
}

export interface Project {
  title: string;
  description: string;
  tags: string[];
  githubUrl?: string;
  liveUrl?: string;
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
  detail: string;
  credentialId: string;
  certNumber?: string;
  summary: string;
  badge: string;
  logo: string;
  width: number;
  height: number;
  alt: string;
}

export interface Education {
  degree: string;
  institution: string;
  duration: string;
  score: string;
}

export const profile: Profile = {
  name: "Mohammed Shibili Basheer",
  title: "Network Security & Cloud Infrastructure Engineer",
  location: "Dubai, UAE",
  email: "shibili227@gmail.com",
  bio: "Network Security and Cloud Infrastructure Engineer with hands-on experience in enterprise firewall administration, multi-site network infrastructure, cloud computing, identity and access management, and cybersecurity operations. Experienced in Fortinet and Sophos security solutions, Microsoft Azure, AWS, Microsoft Sentinel SIEM, and endpoint management. Skilled in infrastructure optimization, security monitoring, IT automation, and supporting enterprise compliance requirements. CCNA, AZ-104, and MD-102 certified, with multiple Best Performer recognitions for technical excellence and operational contributions.",
  certifications: [
    "Cisco Certified Network Associate (CCNA)",
    "Microsoft Certified: Azure Administrator Associate (AZ-104)",
    "Microsoft 365 Certified: Endpoint Administrator Associate (MD-102)",
  ],
};

export const projects: Project[] = [
  {
    title: "Enterprise Network Security & Multi-Site Infrastructure",
    description:
      "Administered enterprise Fortinet FortiGate and Sophos firewalls across multiple network environments with privileged administrative access. Managed firewall security policies, SD-WAN, High Availability (HA), traffic shaping, network segmentation, wireless infrastructure, and SSL/IPsec VPN connectivity. Performed firmware upgrades, network troubleshooting, security log analysis, and infrastructure optimization to maintain operational reliability.",
    tags: [
      "Fortinet FortiGate",
      "Sophos Firewall",
      "SD-WAN",
      "High Availability",
      "Network Security",
      "IPsec/SSL VPN",
      "VLANs",
    ],
  },
  {
    title: "Microsoft Sentinel SIEM & Security Monitoring",
    description:
      "Deployed and configured Microsoft Sentinel for centralized security monitoring and log analytics. Implemented a Linux-based Syslog server on Microsoft Azure to collect and forward network firewall and endpoint security telemetry. Configured analytics rules, security alerts, and log management processes to improve security visibility and threat detection capabilities.",
    tags: [
      "Microsoft Sentinel",
      "SIEM",
      "Azure Virtual Machines",
      "Linux Syslog",
      "Log Analytics",
      "Threat Detection",
      "KQL",
    ],
  },
  {
    title: "Multi-Cloud Infrastructure & Virtual Desktop Solutions",
    description:
      "Administered Microsoft Azure and AWS cloud environments, supporting virtual machines, cloud networking, security configurations, and virtual desktop infrastructure. Managed Windows 365 Cloud PCs and Amazon WorkSpaces, evaluated Azure Virtual Desktop, and troubleshot connectivity, authentication, and performance issues across cloud-hosted environments.",
    tags: [
      "Microsoft Azure",
      "AWS",
      "Windows 365",
      "Amazon WorkSpaces",
      "Azure Virtual Desktop",
      "Cloud Networking",
      "Azure Virtual Network",
    ],
  },
  {
    title: "Identity, Access Management & Endpoint Security",
    description:
      "Administered Microsoft Entra ID, Microsoft Intune, Microsoft 365, and enterprise endpoint security solutions. Managed user identities, device enrollment, Conditional Access, authentication policies, endpoint compliance, and security configurations. Investigated endpoint incidents, application failures, and system crashes using advanced diagnostic tools.",
    tags: [
      "Microsoft Entra ID",
      "Microsoft Intune",
      "Conditional Access",
      "Identity & Access Management",
      "Endpoint Security",
      "Microsoft 365",
      "WinDbg",
    ],
  },
  {
    title: "IT Helpdesk & Workflow Automation",
    description:
      "Designed and developed IT service management workflows using Microsoft Power Platform. Implemented automated ticket assignment, classification, escalation, and resolution workflows through Power Automate, Microsoft Teams Adaptive Cards, and SharePoint. Prototyped a role-based Power Apps helpdesk application with SLA tracking, operational dashboards, and automated notifications.",
    tags: [
      "Power Automate",
      "Power Apps",
      "SharePoint",
      "Microsoft Teams",
      "Adaptive Cards",
      "JSON",
      "IT Automation",
      "ITSM",
    ],
  },
  {
    title: "Hybrid Identity & Cloud Architecture Design",
    description:
      "Designed and documented a proposed hybrid identity architecture integrating Windows Server 2022 Active Directory with Microsoft Entra ID using Microsoft Entra Connect. Evaluated organizational units, identity synchronization, device management, licensing requirements, and deployment considerations. Conducted a separate proof-of-concept and cost analysis for an AWS-hosted Squid proxy solution.",
    tags: [
      "Windows Server 2022",
      "Active Directory",
      "Microsoft Entra Connect",
      "Hybrid Identity",
      "AWS Lightsail",
      "Squid Proxy",
      "Architecture Design",
    ],
  },
  {
    title: "Infrastructure Reporting & Process Automation",
    description:
      "Developed automated infrastructure tracking, operational reporting, and IT inventory management solutions using Microsoft Excel, SharePoint, and Power Automate. Streamlined recurring security reporting and administrative workflows to improve operational efficiency and documentation consistency.",
    tags: [
      "Microsoft Excel",
      "Power Automate",
      "SharePoint",
      "Reporting",
      "Infrastructure Management",
      "Process Automation",
    ],
  },
  {
    title: "Python Data Processing Module",
    description:
      "Developed a Python-based data processing module using structured programming, algorithms, and data structures to streamline data transformation and analysis workflows.",
    tags: [
      "Python",
      "Data Structures",
      "Algorithms",
      "Data Processing",
    ],
    githubUrl: "https://github.com/mohammedshibili",
  },
];

export const skills: SkillGroup[] = [
  {
    category: "Network Security & Firewalls",
    items: [
      "Fortinet FortiGate",
      "Sophos Firewall",
      "Cisco ASA",
      "Cisco Routing & Switching",
      "Palo Alto Networks - Fundamentals",
      "SD-WAN",
      "High Availability (HA)",
      "IPsec & SSL VPNs",
      "Firewall Policy Administration",
      "Network Segmentation & VLANs",
      "Wireless Network Administration",
      "TCP/IP, DNS & DHCP",
      "Wireshark",
    ],
  },
  {
    category: "Cloud Infrastructure & Virtualization",
    items: [
      "Microsoft Azure",
      "Amazon Web Services (AWS)",
      "Azure Virtual Networks & NSGs",
      "Azure Virtual Machines",
      "AWS EC2, VPC & Lightsail",
      "Cloud Networking",
      "Windows 365 Cloud PC",
      "Amazon WorkSpaces",
      "Azure Virtual Desktop",
      "Windows Server 2022",
      "Linux Administration",
    ],
  },
  {
    category: "Cybersecurity & SIEM",
    items: [
      "Microsoft Sentinel",
      "Azure Log Analytics",
      "Linux Syslog",
      "Security Event Monitoring",
      "Threat Detection & Alert Analysis",
      "Endpoint Security",
      "Security Policy Administration",
      "Security Incident Troubleshooting",
      "Kusto Query Language (KQL)",
    ],
  },
  {
    category: "Identity & Endpoint Management",
    items: [
      "Microsoft Entra ID",
      "Microsoft Intune",
      "Microsoft 365 Administration",
      "Exchange Online",
      "Conditional Access",
      "Multi-Factor Authentication (MFA)",
      "Identity & Access Management (IAM)",
      "Active Directory Domain Services",
      "Microsoft Entra Connect",
      "Device Compliance & Configuration",
    ],
  },
  {
    category: "IT Automation & Diagnostics",
    items: [
      "PowerShell",
      "Python",
      "Microsoft Power Automate",
      "Microsoft Power Apps",
      "SharePoint Online",
      "Microsoft Teams Adaptive Cards",
      "JSON",
      "Microsoft Excel Automation",
      "WinDbg",
      "Infrastructure Troubleshooting",
      "IT Service Management",
    ],
  },
  {
    category: "Governance, Compliance & Documentation",
    items: [
      "ISO 27001",
      "ISO 9001",
      "SOC 2 Type II",
      "HIPAA",
      "Security Reporting",
      "Infrastructure Documentation",
      "Standard Operating Procedures (SOPs)",
      "IT Asset Management",
      "Cloud Cost Analysis",
    ],
  },
];

export const socials: SocialLink[] = [
  {
    name: "LinkedIn",
    url: "https://www.linkedin.com/in/mohammedxshibili/",
    label: "linkedin",
  },
  {
    name: "GitHub",
    url: "https://github.com/mohammedshibili",
    label: "github",
  },
  {
    name: "Email",
    url: "mailto:shibili227@gmail.com",
    label: "email",
  },
  {
    name: "WhatsApp",
    url: "https://wa.me/+918606697810",
    label: "whatsapp",
  }
];

export const certifications: Certification[] = [
  {
    id: "ccna",
    title: "Cisco Certified Network Associate (CCNA)",
    issuer: "Cisco",
    detail: "Cisco ID No.: CSCO14508658",
    credentialId: "CSCO14508658",
    summary:
      "Validates enterprise routing, switching, VLAN segmentation, IPsec/VPN connectivity, and foundational network security operations.",
    badge: "CCNA",
    logo: "/images/certifications/ccna-certificate.png",
    width: 600,
    height: 600,
    alt: "Cisco Certified Network Associate (CCNA) official certification badge",
  },
  {
    id: "md-102",
    title: "Microsoft 365 Certified: Endpoint Administrator Associate (MD-102)",
    issuer: "Microsoft",
    detail: "Credential ID: 64C767A685EB600B · Certification No.: D45CE4-68L30E",
    credentialId: "64C767A685EB600B",
    certNumber: "D45CE4-68L30E",
    summary:
      "Demonstrates Microsoft Intune device enrollment, compliance policies, Conditional Access enforcement, and Windows 365 endpoint security.",
    badge: "MD-102 / M365",
    logo: "/images/certifications/m365-endpoint-admin-certificate.png",
    width: 600,
    height: 600,
    alt: "Microsoft 365 Certified: Modern Desktop and Endpoint Administrator Associate official certification badge",
  },
  {
    id: "az-104",
    title: "Microsoft Certified: Azure Administrator Associate (AZ-104)",
    issuer: "Microsoft",
    detail: "Credential ID: 9DED86DD6FFAD7CC · Certification No.: 795F1N-C50AB7",
    credentialId: "9DED86DD6FFAD7CC",
    certNumber: "795F1N-C50AB7",
    summary:
      "Covers Azure virtual networks, NSGs, compute governance, Microsoft Entra ID administration, and cloud monitoring operations.",
    badge: "AZ-104 / Azure",
    logo: "/images/certifications/azure-admin-certificate.jpg",
    width: 457,
    height: 461,
    alt: "Microsoft Certified: Azure Administrator Associate official certification badge",
  },
];

export const education: Education[] = [
  {
    degree: "Bachelor of Technology in Information Technology",
    institution: "APJ Abdul Kalam Technological University",
    duration: "July 2019 – December 2023",
    score: "CGPA: 7.0 / 10.0",
  },
];
