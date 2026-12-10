/**
 * Portfolio domain data contracts and template token placeholders.
 * Replace `{{TOKEN}}` placeholders with final profile, project, skill, and social content.
 */

export type SocialPlatform = 'github' | 'linkedin' | 'x' | 'website';

export interface SocialLink {
  platform: SocialPlatform;
  label: string;
  url: string;
}

export interface Profile {
  name: string;
  role: string;
  tagline: string;
  bio: string;
  email: string;
  location: string;
  availability: string;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  tags: string[];
  repoUrl?: string;
  liveUrl?: string;
  year?: string;
  featured?: boolean;
}

export type SkillCategory = 'Frontend' | 'Backend' | 'Tools & Cloud';

export interface Skill {
  name: string;
  category: SkillCategory;
}

export const profile: Profile = {
  name: '{{USER_NAME}}',
  role: '{{USER_TITLE}}',
  tagline: '{{USER_TAGLINE}}',
  bio: '{{USER_BIO}}',
  email: '{{USER_EMAIL}}',
  location: '{{USER_LOCATION}}',
  availability: '{{USER_AVAILABILITY}}',
};

export const projects: Project[] = [
  {
    id: 'project-1',
    title: '{{PROJECT_1_NAME}}',
    description: '{{PROJECT_1_DESCRIPTION}}',
    tags: ['{{PROJECT_1_TECH_1}}', '{{PROJECT_1_TECH_2}}', '{{PROJECT_1_TECH_3}}'],
    repoUrl: 'https://github.com/{{GITHUB_USERNAME}}/{{PROJECT_1_SLUG}}',
    liveUrl: 'https://{{PROJECT_1_DOMAIN}}',
    year: '{{PROJECT_1_YEAR}}',
    featured: true,
  },
  {
    id: 'project-2',
    title: '{{PROJECT_2_NAME}}',
    description: '{{PROJECT_2_DESCRIPTION}}',
    tags: ['{{PROJECT_2_TECH_1}}', '{{PROJECT_2_TECH_2}}', '{{PROJECT_2_TECH_3}}'],
    repoUrl: 'https://github.com/{{GITHUB_USERNAME}}/{{PROJECT_2_SLUG}}',
    liveUrl: 'https://{{PROJECT_2_DOMAIN}}',
    year: '{{PROJECT_2_YEAR}}',
    featured: true,
  },
  {
    id: 'project-3',
    title: '{{PROJECT_3_NAME}}',
    description: '{{PROJECT_3_DESCRIPTION}}',
    tags: ['{{PROJECT_3_TECH_1}}', '{{PROJECT_3_TECH_2}}', '{{PROJECT_3_TECH_3}}'],
    repoUrl: 'https://github.com/{{GITHUB_USERNAME}}/{{PROJECT_3_SLUG}}',
    liveUrl: 'https://{{PROJECT_3_DOMAIN}}',
    year: '{{PROJECT_3_YEAR}}',
  },
  {
    id: 'project-4',
    title: '{{PROJECT_4_NAME}}',
    description: '{{PROJECT_4_DESCRIPTION}}',
    tags: ['{{PROJECT_4_TECH_1}}', '{{PROJECT_4_TECH_2}}', '{{PROJECT_4_TECH_3}}'],
    repoUrl: 'https://github.com/{{GITHUB_USERNAME}}/{{PROJECT_4_SLUG}}',
    liveUrl: 'https://{{PROJECT_4_DOMAIN}}',
    year: '{{PROJECT_4_YEAR}}',
  },
];

export const skills: Skill[] = [
  { name: '{{SKILL_FRONTEND_1}}', category: 'Frontend' },
  { name: '{{SKILL_FRONTEND_2}}', category: 'Frontend' },
  { name: '{{SKILL_FRONTEND_3}}', category: 'Frontend' },
  { name: '{{SKILL_FRONTEND_4}}', category: 'Frontend' },
  { name: '{{SKILL_BACKEND_1}}', category: 'Backend' },
  { name: '{{SKILL_BACKEND_2}}', category: 'Backend' },
  { name: '{{SKILL_BACKEND_3}}', category: 'Backend' },
  { name: '{{SKILL_BACKEND_4}}', category: 'Backend' },
  { name: '{{SKILL_TOOLS_1}}', category: 'Tools & Cloud' },
  { name: '{{SKILL_TOOLS_2}}', category: 'Tools & Cloud' },
  { name: '{{SKILL_TOOLS_3}}', category: 'Tools & Cloud' },
  { name: '{{SKILL_TOOLS_4}}', category: 'Tools & Cloud' },
];

export const socials: SocialLink[] = [
  {
    platform: 'github',
    label: 'GitHub',
    url: 'https://github.com/{{GITHUB_USERNAME}}',
  },
  {
    platform: 'linkedin',
    label: 'LinkedIn',
    url: 'https://linkedin.com/in/{{LINKEDIN_USERNAME}}',
  },
  {
    platform: 'x',
    label: 'X',
    url: 'https://x.com/{{X_HANDLE}}',
  },
  {
    platform: 'website',
    label: 'Website',
    url: 'https://{{USER_WEBSITE}}',
  },
];
