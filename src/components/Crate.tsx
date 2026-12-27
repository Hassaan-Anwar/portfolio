'use client';

import { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { INDEX_KEY, RECORDS, SECTION_NAMES } from '@/data/sections';
import useIsMobile from '@/hooks/useIsMobile';
import { type ActiveSection, useMusicStore } from '@/store/musicStore';
import VinylRecord from './VinylRecord';

/** Room above the records for one to be lifted, and how much of the crate's lip shows below them. */
const HEADROOM = 8;
const LIP_BELOW = 28;
const INSET = 10;
/** The record on the deck is 240px across, so a dragged one grows to match. */
const DECK_DISC = 240;

export const crateHeight = (coverSize: number) => HEADROOM + coverSize + LIP_BELOW;

export default function Crate({ section, coverSize, width, onPlayed }: {
    section: ActiveSection;
    coverSize: number;
    width: number;
    onPlayed?: () => void;
}) {
    const isMobile = useIsMobile();
    const calm = useReducedMotion();
    const records = RECORDS[section];
    const playing = useMusicStore((s) => (s.activeSection === section ? s[INDEX_KEY[section]] : null));
    const { setHeld, setOverDeck, setDragging, playRecord } = useMusicStore.getState();

    // The crate is a ring: whichever record is at the front, the rest follow in order.
    const [front, setFront] = useState(playing ?? 0);
    const [lastPlaying, setLastPlaying] = useState(playing);
    if (playing !== lastPlaying) {
        setLastPlaying(playing);
        if (playing !== null) setFront(playing);
    }

    const [hovered, setHovered] = useState<number | null>(null);
    const [dragged, setDragged] = useState<number | null>(null);
    const [leaning, setLeaning] = useState<number | null>(null);
    const moved = useRef(false);
    const playDistance = isMobile ? 90 : 200;

    const step = records.length > 1
        ? Math.min(coverSize + 6, (width - INSET * 2 - coverSize) / (records.length - 1))
        : 0;

    const play = (index: number) => {
        playRecord(section, index);
        onPlayed?.();
    };

    // Picked up and put straight back: the record leans towards the deck and the platter
    // stays lit, which shows where it wants to go without a word of instruction.
    const lean = (index: number) => {
        setHeld(records[index].color);
        setLeaning(index);
        setTimeout(() => {
            setLeaning((i) => (i === index ? null : i));
            if (!useMusicStore.getState().isDragging) setHeld(null);
        }, 900);
    };

    const tap = (index: number) => {
        if (isMobile) {
            setHeld(null);
            play(index);
        } else if (index === front) {
            lean(index);
        } else {
            setHeld(null);
            setFront(index);
        }
    };

    const title = (index: number) => {
        const record = records[index];
        return 'title' in record ? record.title : record.company;
    };
    const named = dragged ?? hovered;
    const count = playing !== null && records.length > 1
        ? `${playing + 1} of ${records.length}`
        : `${records.length} ${records.length === 1 ? 'record' : 'records'}`;

    return (
        <section
            className="crate"
            aria-label={SECTION_NAMES[section]}
            style={{ width, height: crateHeight(coverSize), zIndex: dragged === null ? undefined : 50 }}
        >
            <div className="crate-back" />

            {records.map((record, index) => {
                const place = (index - front + records.length) % records.length;
                const isPlaying = index === playing;
                return (
                    <motion.div
                        key={record.vinylLabel}
                        className="crate-slot"
                        initial={false}
                        animate={{
                            x: INSET + place * step,
                            y: isPlaying ? 0 : HEADROOM,
                            filter: `brightness(${hovered === index ? 1 : 1 - place * 0.07})`,
                        }}
                        transition={calm ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 28 }}
                        style={{ width: coverSize, height: coverSize, zIndex: dragged === index ? 99 : 20 - place }}
                    >
                        <motion.div
                            role="button"
                            tabIndex={0}
                            aria-label={`Play ${title(index)}`}
                            aria-current={isPlaying || undefined}
                            className="crate-record"
                            drag={isMobile ? 'x' : true}
                            dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
                            dragElastic={0.8}
                            dragSnapToOrigin
                            whileDrag={{ scale: isMobile ? 1.1 : DECK_DISC / coverSize }}
                            onHoverStart={() => setHovered(index)}
                            onHoverEnd={() => setHovered((i) => (i === index ? null : i))}
                            onKeyDown={(e) => {
                                if (e.key !== 'Enter' && e.key !== ' ') return;
                                e.preventDefault();
                                play(index);
                            }}
                            onTapStart={() => {
                                moved.current = false;
                                setHeld(record.color);
                            }}
                            onTap={(e) => {
                                // Framer also taps on Enter, which has already played it.
                                if (!moved.current && !(e instanceof KeyboardEvent)) tap(index);
                            }}
                            onTapCancel={() => {
                                if (!moved.current) setHeld(null);
                            }}
                            onDragStart={() => {
                                moved.current = true;
                                setHeld(record.color);
                                setDragged(index);
                                setDragging(true);
                            }}
                            onDrag={(_, info) => setOverDeck(info.offset.x > playDistance)}
                            onDragEnd={(_, info) => {
                                setDragged(null);
                                setDragging(false);
                                setHeld(null);

                                if (Math.abs(info.offset.x) < 24 && Math.abs(info.offset.y) < 24) {
                                    tap(index);
                                } else if (info.offset.x > playDistance) {
                                    play(index);
                                } else if (info.offset.x < (isMobile ? -70 : -100)) {
                                    // Flicked away: it goes to the back of the crate.
                                    setFront((index + 1) % records.length);
                                }
                            }}
                        >
                            <motion.div
                                animate={leaning === index && !calm ? { x: [0, 64, 56, 0], rotate: [0, 7, 6, 0] } : { x: 0, rotate: 0 }}
                                transition={{ duration: leaning === index ? 0.85 : 0.2, times: leaning === index ? [0, 0.35, 0.6, 1] : undefined, ease: 'easeInOut' }}
                            >
                                <VinylRecord
                                    size={coverSize}
                                    color={record.color}
                                    accentGlow={record.accentGlow}
                                    cover={record.cover}
                                    isActive={isPlaying}
                                />
                            </motion.div>
                        </motion.div>
                    </motion.div>
                );
            })}

            <div className={`crate-lip finish-${section}`}>
                <span className={`name-plate finish-${section}-plate`}>{SECTION_NAMES[section]}</span>
                <span className="crate-note">{named === null ? count : title(named)}</span>
            </div>
        </section>
    );
}
