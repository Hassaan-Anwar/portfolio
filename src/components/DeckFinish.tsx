'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { SECTION_NAMES } from '@/data/sections';
import type { ActiveSection } from '@/store/musicStore';

/*
 * Every section has its own material: purple for About, walnut for Featured, brushed
 * aluminium for Experience, and a clear shell over a circuit board for Projects.
 * The deck and the crates share them. The materials themselves live in globals.css.
 */

const DECK_TRACES = [
    'M34 48V72L62 100M42 48V69L69 96M50 48V66L77 93M58 48V63L85 90',
    'M150 0V16L162 28V48M158 0V13L170 25V48M166 0V10L178 22V48',
    'M0 150H26L56 180M0 158H23L56 191M0 166H20L56 202',
    'M360 128H338L304 162M360 136H341L304 173M360 144H344L304 184',
    'M20 268V236L58 198M28 262V240L62 206',
    'M0 306H70L96 280M0 314H73L107 280M0 322H76L118 280',
    'M300 268V244L290 234M244 306L222 284M252 306L230 284M206 312V292',
    'M250 34V22L236 8V0M214 0V20L222 28V44',
];
const DECK_VIAS = [[20, 272], [28, 266], [300, 272], [247, 309], [255, 309], [206, 316], [250, 38]];

/** The board under the clear shell. Drawn in the colour of the record that is playing. */
function CircuitBoard({ color }: { color: string }) {
    return (
        <svg viewBox="0 0 360 380" className="deck-board" style={{ color }} aria-hidden>
            {DECK_TRACES.map((d) => <path key={d} d={d} />)}
            {DECK_VIAS.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="3.5" />)}
            <rect className="deck-chip" x="24" y="24" width="44" height="22" rx="2" />
            <path className="deck-pins" d="M34 24V19M42 24V19M50 24V19M58 24V19" />
        </svg>
    );
}

/** The four casings, stacked. Only the one for the current section shows. */
export function DeckFinish({ section, color }: { section: ActiveSection; color: string }) {
    return (['about', 'bestsellers', 'experience', 'projects'] as const).map((key) => (
        <div key={key} aria-hidden className={`deck-finish finish-${key}`} style={{ opacity: key === section ? 1 : 0 }}>
            {key === 'projects' && <CircuitBoard color={color} />}
        </div>
    ));
}

/** The badge on the front of the deck. It flips over when the section changes. */
export function NamePlate({ section }: { section: ActiveSection }) {
    const calm = useReducedMotion();
    return (
        <div className="deck-plate" role="status">
            <AnimatePresence mode="wait" initial={false}>
                <motion.span
                    key={section}
                    className={`name-plate finish-${section}-plate`}
                    initial={calm ? { opacity: 0 } : { rotateX: 90 }}
                    animate={calm ? { opacity: 1 } : { rotateX: 0 }}
                    exit={calm ? { opacity: 0 } : { rotateX: -90 }}
                    transition={{ duration: 0.18 }}
                >
                    {SECTION_NAMES[section]}
                </motion.span>
            </AnimatePresence>
        </div>
    );
}
