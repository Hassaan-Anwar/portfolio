import type { ActiveSection } from '@/store/musicStore';
import { EXPERIENCES } from '@/data/experience';
import { ABOUT, FEATURED } from '@/data/info';
import { PROJECTS } from '@/data/projects';

/** Crate order, top to bottom. Next and previous walk it too. */
export const SECTIONS = ['about', 'bestsellers', 'experience', 'projects'] as const;

export const SECTION_NAMES: Record<ActiveSection, string> = {
    about: 'About me',
    bestsellers: 'Featured',
    experience: 'Experience',
    projects: 'Projects',
};

export const RECORDS = {
    about: ABOUT,
    bestsellers: FEATURED,
    experience: EXPERIENCES,
    projects: PROJECTS,
};

export const INDEX_KEY = {
    about: 'currentAboutIndex',
    bestsellers: 'currentBestsellersIndex',
    experience: 'currentExperienceIndex',
    projects: 'currentProjectIndex',
} as const;
