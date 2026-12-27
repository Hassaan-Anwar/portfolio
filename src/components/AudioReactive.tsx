'use client';

import { useEffect, useRef } from 'react';
import { BAND_COUNT, onAudioFrame, prefersReducedMotion } from '@/lib/audioReactive';

/** Player bar spectrum: one bar per frequency band of the song that is playing. */
export function SpectrumBars({ color }: { color: string }) {
    const barsRef = useRef<(HTMLDivElement | null)[]>([]);

    useEffect(() => onAudioFrame(({ bands }) => {
        barsRef.current.forEach((bar, i) => {
            if (bar) bar.style.height = `${3 + bands[i] * 25}px`;
        });
    }), []);

    return (
        <>
            {Array.from({ length: BAND_COUNT }, (_, i) => (
                <div
                    key={i}
                    ref={(el) => { barsRef.current[i] = el; }}
                    style={{ width: '3px', height: '3px', background: color, borderRadius: '2px' }}
                />
            ))}
        </>
    );
}

/** Light spilling out from under the platter. Swells with the bass. */
export function PlatterGlow({ glow, size, top }: { glow: string; size: number; top: number }) {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const calm = prefersReducedMotion();
        return onAudioFrame(({ bass, beat }) => {
            if (!ref.current) return;
            const push = calm ? 0 : bass * 0.6 + beat * 0.4;
            ref.current.style.opacity = String(0.25 + push * 0.75);
            ref.current.style.transform = `translateX(-50%) scale(${1 + push * 0.12})`;
        });
    }, []);

    return (
        <div
            ref={ref}
            aria-hidden
            style={{
                position: 'absolute',
                top: top - 40,
                left: '50%',
                width: size + 80,
                height: size + 80,
                borderRadius: '50%',
                background: `radial-gradient(circle, ${glow} 55%, transparent 71%)`,
                opacity: 0.25,
                transform: 'translateX(-50%)',
                willChange: 'transform, opacity',
                pointerEvents: 'none',
            }}
        />
    );
}

function Lamp({ color, glow, band }: { color: string; glow: string; band: 'bass' | 'treble' }) {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const calm = prefersReducedMotion();
        return onAudioFrame((frame) => {
            if (ref.current) ref.current.style.opacity = String(calm ? frame.energy : frame[band]);
        });
    }, [band]);

    return (
        <div style={{ position: 'relative', width: '16px', height: '16px', borderRadius: '50%', background: 'radial-gradient(circle, #666, #111)', boxShadow: '0 2px 6px rgba(0,0,0,0.8), inset 0 1px 2px rgba(255,255,255,0.3)' }}>
            <div
                ref={ref}
                style={{ position: 'absolute', inset: '2px', borderRadius: '50%', background: `radial-gradient(circle at 40% 35%, #fff, ${color} 45%)`, boxShadow: `0 0 12px 2px ${glow}`, opacity: 0 }}
            />
        </div>
    );
}

/** The two plinth lamps: left follows the bass, right follows the highs. */
export function SignalLamps({ color, glow }: { color: string; glow: string }) {
    return (
        <div style={{ display: 'flex', gap: '12px' }}>
            <Lamp color={color} glow={glow} band="bass" />
            <Lamp color={color} glow={glow} band="treble" />
        </div>
    );
}

/** Opens its mouth on the kick. Shuts up when the music does. */
export function PopCat() {
    const openRef = useRef<HTMLImageElement>(null);
    const shutRef = useRef<HTMLImageElement>(null);

    useEffect(() => {
        const calm = prefersReducedMotion();
        return onAudioFrame(({ beat }) => {
            const open = !calm && beat > 0.4;
            if (openRef.current) openRef.current.style.visibility = open ? 'visible' : 'hidden';
            if (shutRef.current) shutRef.current.style.visibility = open ? 'hidden' : 'visible';
        });
    }, []);

    const sprite = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', imageRendering: 'pixelated' } as const;

    return (
        <div style={{ position: 'relative', width: '48px', height: '48px', opacity: 0.9 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={shutRef} src="/pixel_cat_shut.png" alt="Pixel cat" style={sprite} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={openRef} src="/pixel_cat_open.png" alt="" style={{ ...sprite, visibility: 'hidden' }} />
        </div>
    );
}

/** Coloured light across the bottom of the room. */
export function FloorGlow({ glow }: { glow: string }) {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const calm = prefersReducedMotion();
        return onAudioFrame(({ bass, energy }) => {
            if (ref.current) ref.current.style.opacity = String(0.25 + (calm ? energy * 0.3 : bass * 0.75));
        });
    }, []);

    return (
        <div
            ref={ref}
            aria-hidden
            className="absolute bottom-0 left-0 right-0 pointer-events-none"
            style={{
                height: 220,
                background: `linear-gradient(to top, color-mix(in srgb, ${glow} 45%, transparent), transparent)`,
                opacity: 0.25,
                zIndex: 0,
            }}
        />
    );
}
