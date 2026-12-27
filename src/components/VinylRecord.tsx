'use client';

import Image from 'next/image';
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useMusicStore } from '@/store/musicStore';

// Multi-stop radial gradient that simulates vinyl grooves (lands & grooves alternating)
const DISC_BG = `radial-gradient(circle,
  #222 0% 25%,
  #0c0c0c 25% 27%, #1c1c1c 27% 31%,
  #0c0c0c 31% 33%, #1c1c1c 33% 38%,
  #0c0c0c 38% 40%, #1c1c1c 40% 45%,
  #0c0c0c 45% 47%, #1c1c1c 47% 53%,
  #0c0c0c 53% 55%, #1c1c1c 55% 61%,
  #0c0c0c 61% 63%, #1c1c1c 63% 70%,
  #0c0c0c 70% 72%, #1c1c1c 72% 80%,
  #0c0c0c 80% 82%, #1c1c1c 82% 91%,
  #0c0c0c 91% 93%, #1a1a1a 93% 100%
)`;

interface Props {
    /** Width of the square sleeve in px. */
    size: number;
    color: string;
    accentGlow: string;
    cover: string;
    /** It is on the deck, so the sleeve in the crate is empty. */
    isActive: boolean;
}

export default function VinylRecord({ size, color, accentGlow, cover, isActive }: Props) {
    const [isHovered, setIsHovered] = useState(false);
    const [isPressed, setIsPressed] = useState(false);

    // Dimensions
    const SLEEVE = size;
    const DISC = size - 4;   // Slightly smaller so it hides behind the sleeve

    // Sift interactions limit the slide-out visually to indicate interactivity
    const HOVER_SLIDE = 16;

    const isDragging = useMusicStore(s => s.isDragging);
    // Over the platter the sleeve slips away, so it is the vinyl that gets put down
    const isLanding = useMusicStore(s => s.overDeck && s.heldColor === color);

    // Force clear sticky hover states on mobile when dragging starts
    useEffect(() => {
        if (isDragging) {
            setIsHovered(false);
            setIsPressed(false);
        }
    }, [isDragging]);

    // Calculate dynamic state
    const currentSlide = (isHovered && !isActive && !isPressed && !isDragging) ? HOVER_SLIDE : 0;

    return (
        <motion.div
            onHoverStart={() => setIsHovered(true)}
            onHoverEnd={() => { setIsHovered(false); setIsPressed(false); }}
            onTapStart={() => setIsPressed(true)}
            onTap={() => setIsPressed(false)}
            onTapCancel={() => setIsPressed(false)}
            className="relative focus:outline-none flex flex-col items-start select-none"
            initial={{ width: SLEEVE }}
            animate={{
                width: SLEEVE + currentSlide,
                y: isPressed || isHovered ? -8 : 0,
            }}
            transition={{ type: 'spring', stiffness: 400, damping: 28 }}
            style={{
                height: SLEEVE,
                userSelect: 'none',
                WebkitUserSelect: 'none',

            }}
            draggable={false}
        >
            {/* ── VINYL DISC (Layer 1 - Bottom) ── */}
            <motion.div
                className="rounded-full"
                style={{
                    visibility: isActive ? 'hidden' : 'visible',
                    position: 'absolute',
                    width: DISC,
                    height: DISC,
                    top: (SLEEVE - DISC) / 2,
                    background: DISC_BG,
                    zIndex: 1,
                    boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                }}
                initial={false}
                animate={{
                    left: currentSlide > 0 ? currentSlide : (SLEEVE - DISC) / 2,
                }}
                transition={{ type: 'spring', stiffness: 350, damping: 25 }}
            >
                {/* Shine overlay */}
                <div
                    className="absolute inset-0 rounded-full pointer-events-none"
                    style={{
                        background: 'conic-gradient(from 45deg, transparent 0%, rgba(255,255,255,0.06) 10%, transparent 20%, transparent 40%, rgba(255,255,255,0.04) 50%, transparent 60%, transparent 90%, rgba(255,255,255,0.06) 100%)',
                    }}
                />

                {/* Center label */}
                <div
                    className="absolute rounded-full overflow-hidden"
                    style={{
                        width: DISC * 0.32,
                        height: DISC * 0.32,
                        top: '50%',
                        left: '50%',
                        transform: 'translate(-50%, -50%)',
                        background: color,
                        zIndex: 2
                    }}
                >
                    <Image src={cover} alt="" fill sizes="96px" draggable={false} />
                </div>

                {/* Spindle Hole */}
                <div
                    style={{
                        position: 'absolute',
                        width: '4px',
                        height: '4px',
                        borderRadius: '50%',
                        background: '#111',
                        top: '50%',
                        left: '50%',
                        transform: 'translate(-50%, -50%)',
                        zIndex: 3,
                    }}
                />
            </motion.div>

            {/* ── SLEEVE (Layer 2 - Top) ── */}
            <motion.div
                className="absolute overflow-hidden"
                animate={{ opacity: isPressed || isLanding ? 0 : 1 }}
                transition={{ duration: 0.15 }}
                style={{
                    width: SLEEVE,
                    height: SLEEVE,
                    top: 0,
                    left: 0,
                    zIndex: 2,
                    borderRadius: '3px',
                    background: color,
                    border: `1.5px solid ${color}44`,
                    boxShadow: isActive
                        ? `0 0 0 2px ${color}, 0 0 18px ${accentGlow}`
                        : '5px 4px 10px rgba(0,0,0,0.7)',
                    transition: 'box-shadow 0.4s ease',
                }}
            >
                <Image src={cover} alt="" fill sizes="240px" draggable={false} style={{ pointerEvents: 'none' }} />

                {/* Sleeve Gloss Overlay */}
                <div
                    style={{
                        position: 'absolute', inset: 0, pointerEvents: 'none',
                        background: 'linear-gradient(105deg, rgba(255,255,255,0.08) 0%, transparent 40%)'
                    }}
                />
            </motion.div>
        </motion.div>
    );
}
