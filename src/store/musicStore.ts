import { create } from 'zustand';
import type { InfoPresentation } from '@/data/info';
import { EXPERIENCES } from '@/data/experience';
import { PROJECTS } from '@/data/projects';
import { ABOUT, FEATURED } from '@/data/info';

export type ActiveSection = 'about' | 'bestsellers' | 'projects' | 'experience';

export interface Project extends InfoPresentation {
  id: number;
  title: string;
  subtitle: string;
  year: string;
  description: string;
  longDescription: string | string[];
  techStack: string[];
  color: string;
  accentGlow: string;
  githubUrl?: string;
  liveUrl?: string;
  vinylLabel: string;
  shortTitle: string;
  coverFont: string;
}

interface MusicStore {
  activeSection: ActiveSection;
  currentAboutIndex: number;
  currentBestsellersIndex: number;
  currentProjectIndex: number;
  currentExperienceIndex: number;
  isPlaying: boolean;
  muted: boolean;
  modalOpen: boolean;
  isDragging: boolean;
  /** Colour of the record in the visitor's hand, or null. Lights up the platter. */
  heldColor: string | null;
  /** The held record is far enough across that letting go will play it. */
  overDeck: boolean;
  /** The color of the currently active item — updates on every record change. */
  activeColor: string;
  /** The glow rgba of the currently active item. */
  activeGlow: string;
  /** Master volume 0–1, default 0.5 */
  volume: number;

  setCurrentAbout: (index: number) => void;
  setCurrentBestsellers: (index: number) => void;
  setCurrentProject: (index: number) => void;
  setCurrentExperience: (index: number) => void;
  next: () => void;
  prev: () => void;
  togglePlay: () => void;
  toggleMute: () => void;
  openModal: () => void;
  closeModal: () => void;
  setDragging: (v: boolean) => void;
  setHeld: (color: string | null) => void;
  setOverDeck: (v: boolean) => void;
  setVolume: (v: number) => void;
}

const INDEX_KEY = {
  about: 'currentAboutIndex',
  bestsellers: 'currentBestsellersIndex',
  experience: 'currentExperienceIndex',
  projects: 'currentProjectIndex',
} as const;

const RECORDS = { about: ABOUT, bestsellers: FEATURED, experience: EXPERIENCES, projects: PROJECTS };

/** Every record in crate order. Next and previous walk this list and loop at the ends. */
const PLAYLIST = (['about', 'bestsellers', 'experience', 'projects'] as const).flatMap((section) =>
  RECORDS[section].map((_, index) => ({ section, index }))
);

function play(section: ActiveSection, index: number): Partial<MusicStore> {
  const items = RECORDS[section];
  const item = items[index % items.length];
  return {
    activeSection: section,
    [INDEX_KEY[section]]: index,
    isPlaying: true,
    activeColor: item.color,
    activeGlow: item.accentGlow,
  };
}

function skip(state: MusicStore, by: 1 | -1) {
  const current = PLAYLIST.findIndex(
    ({ section, index }) => section === state.activeSection && index === state[INDEX_KEY[section]]
  );
  const { section, index } = PLAYLIST[(current + by + PLAYLIST.length) % PLAYLIST.length];
  return play(section, index);
}

export const useMusicStore = create<MusicStore>((set) => ({
  activeSection: 'about',
  currentAboutIndex: 0,
  currentBestsellersIndex: 0,
  currentProjectIndex: 0,
  currentExperienceIndex: 0,
  isPlaying: true,
  muted: false,
  modalOpen: false,
  isDragging: false,
  heldColor: null,
  overDeck: false,
  activeColor: ABOUT[0].color,
  activeGlow: ABOUT[0].accentGlow,
  volume: 0.5,

  setCurrentAbout: (index) => set(play('about', index)),
  setCurrentBestsellers: (index) => set(play('bestsellers', index)),
  setCurrentProject: (index) => set(play('projects', index)),
  setCurrentExperience: (index) => set(play('experience', index)),

  next: () => set((s) => skip(s, 1)),
  prev: () => set((s) => skip(s, -1)),

  togglePlay: () => set((s) => ({ isPlaying: !s.isPlaying })),
  toggleMute: () => set((s) => ({ muted: !s.muted })),
  openModal: () => set({ modalOpen: true }),
  closeModal: () => set({ modalOpen: false }),
  setDragging: (v) => set({ isDragging: v }),
  setHeld: (color) => set({ heldColor: color, overDeck: false }),
  setOverDeck: (v) => set((s) => (s.overDeck === v ? s : { overDeck: v })),
  setVolume: (v) => set({ volume: Math.max(0, Math.min(1, v)) }),
}));
