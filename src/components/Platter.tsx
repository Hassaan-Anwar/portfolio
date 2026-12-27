'use client';

import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import { DISC_SPEED, grabRecord, releaseRecord, turnRecord } from '@/lib/deckAudio';
import { useMusicStore } from '@/store/musicStore';

/** The turning record. It has weight: it spins up, winds down, and can be held and scratched. */
export function SpinningDisc({ size, isPlaying, background, glow, children }: {
    size: number;
    isPlaying: boolean;
    background: string;
    glow: string;
    children: ReactNode;
}) {
    const ref = useRef<HTMLDivElement>(null);
    const playing = useRef(isPlaying);
    const hand = useRef<{ last: number; turned: number } | null>(null);
    const angle = useRef(0);

    useEffect(() => { playing.current = isPlaying; }, [isPlaying]);

    useEffect(() => {
        let speed = 0;
        let last = performance.now();
        let raf = 0;
        const turn = (now: number) => {
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            if (hand.current) {
                speed = 0;
            } else {
                const target = playing.current ? DISC_SPEED : 0;
                speed += (target - speed) * (1 - Math.exp(-dt / (target ? 0.15 : 0.3)));
                if (!target && speed < 0.5) speed = 0;
                angle.current = (angle.current + speed * dt) % 360;
            }
            if (ref.current) ref.current.style.transform = `rotate(${angle.current}deg)`;
            raf = requestAnimationFrame(turn);
        };
        raf = requestAnimationFrame(turn);
        return () => {
            cancelAnimationFrame(raf);
            // The record was swapped while someone was holding it.
            if (hand.current) releaseRecord();
        };
    }, []);

    const pointerAngle = (e: PointerEvent<HTMLDivElement>) => {
        const box = e.currentTarget.getBoundingClientRect();
        return Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2) * (180 / Math.PI);
    };

    const letGo = () => {
        if (!hand.current) return;
        hand.current = null;
        releaseRecord();
    };

    return (
        <div
            className="record-disc"
            onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                hand.current = { last: pointerAngle(e), turned: 0 };
                grabRecord();
            }}
            onPointerMove={(e) => {
                if (!hand.current) return;
                const now = pointerAngle(e);
                const delta = ((now - hand.current.last + 540) % 360) - 180;
                hand.current.last = now;
                hand.current.turned += delta;
                angle.current += delta;
                turnRecord(hand.current.turned);
            }}
            onPointerUp={letGo}
            onPointerCancel={letGo}
            onLostPointerCapture={letGo}
            style={{ width: size, height: size, borderRadius: '50%', touchAction: 'none', position: 'relative' }}
        >
            <div
                ref={ref}
                style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: '50%',
                    background,
                    boxShadow: `0 4px 12px rgba(0,0,0,0.9), 0 0 28px ${glow}`,
                    transition: 'box-shadow 0.5s',
                }}
            >
                {children}
            </div>
        </div>
    );
}

/**
 * While a record is in someone's hand, the platter lights up in that record's colour.
 * It goes solid once letting go would play it.
 */
export function LandingRing({ size, top }: { size: number; top: number }) {
    const heldColor = useMusicStore((s) => s.heldColor);
    const overDeck = useMusicStore((s) => s.overDeck);

    return (
        <div
            aria-hidden
            className={heldColor && !overDeck ? 'landing-ring landing-ring-waiting' : 'landing-ring'}
            style={{
                top,
                width: size,
                height: size,
                opacity: heldColor ? 1 : 0,
                border: `3px ${overDeck ? 'solid' : 'dashed'} ${heldColor ?? 'transparent'}`,
                boxShadow: overDeck && heldColor ? `0 0 36px ${heldColor}, inset 0 0 36px ${heldColor}` : 'none',
            }}
        />
    );
}
