/**
 * Portfolio domain data contracts and placeholder content.
 * Phase 2 (Claude Code) will populate the concrete entries below.
 */

export interface SocialLink {
  platform: string;
  label: string;
  url: string;
  icon?: string;
}

export interface Profile {
  name: string;
  role: string;
  tagline: string;
  bio: string;
  email: string;
  location?: string;
  availability?: string;
  avatarUrl?: string;
  resumeUrl?: string;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  tags: string[];
  liveUrl?: string;
  repoUrl?: string;
  imageUrl?: string;
  featured?: boolean;
  year?: string;
}

export type SkillCategory = 'Frontend' | 'Backend' | 'Tools' | 'Cloud' | (string & {});

export type SkillProficiency = 'Core' | 'Proficient' | 'Familiar';

export interface Skill {
  name: string;
  category: SkillCategory;
  proficiency?: SkillProficiency;
  icon?: string;
}

export const profile: Profile = {
  name: 'PLACEHOLDER: NAME',
  role: 'PLACEHOLDER: ROLE',
  tagline: 'PLACEHOLDER: TAGLINE',
  bio: 'PLACEHOLDER: BIO',
  email: 'hello@example.com',
};

export const projects: Project[] = [];

export const skills: Skill[] = [];

export const socialLinks: SocialLink[] = [];
