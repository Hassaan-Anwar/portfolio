'use client';

import { type ReactNode, useLayoutEffect, useRef } from 'react';

/*
 * The pass hangs on two elastic straps and can be grabbed and thrown. Lengths are in the
 * setlist's own drawing unit (--u), so it feels the same at every size.
 */

const STRAP_BOX = 122;            // height of .setlist-lanyard
const HANG = 123;                 // anchor to the slot in the card, at rest
const SLOT = 15;                  // top of the card to its slot
const GRAVITY = 2600;             // u/s²
const STIFFNESS = 170;            // strap pull per u of stretch
const REACH = 520;                // how far it can be stretched before it will not give any more
const TOP_SPEED = 1700;
const BOUNCE = 0.5;
const TILT = 2 * (Math.PI / 180); // it never hangs quite straight

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

export default function BackstagePass({ children }: { children: ReactNode }) {
    const passRef = useRef<HTMLElement>(null);
    const strapsRef = useRef<HTMLDivElement>(null);
    const backRef = useRef<SVGPathElement>(null);
    const frontRef = useRef<SVGPathElement>(null);
    const cardRef = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        const pass = passRef.current;
        const straps = strapsRef.current;
        const card = cardRef.current;
        const stage = pass?.parentElement;
        if (!pass || !straps || !card || !stage) return;

        const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        // Everything below is in px from the top left of the pass. x, y is the slot in the card.
        let u = 1;
        let anchor = 0;
        let rest = HANG;
        let box = { left: 0, right: 0, top: 0, bottom: 0 };
        let x = 0, y = 0, vx = 0, vy = 0, angle = 0, spin = 0;
        let hand: { id: number; px: number; py: number; gx: number; gy: number; startX: number; startY: number } | null = null;
        let dragged = false;
        let raf = 0;
        let last = 0;

        const measure = () => {
            u = straps.offsetHeight / STRAP_BOX;
            anchor = pass.offsetWidth / 2;
            rest = HANG * u;
            const outer = stage.getBoundingClientRect();
            const own = pass.getBoundingClientRect();
            const half = card.offsetWidth / 2;
            box = {
                left: Math.min(anchor, outer.left - own.left + half),
                right: Math.max(anchor, outer.right - own.left - half),
                top: 34 * u,
                bottom: Math.max(rest, outer.bottom - own.top - card.offsetHeight + SLOT * u),
            };
        };

        const draw = () => {
            card.style.transform = `translate(${x - anchor}px, ${y - rest}px) rotate(${angle + TILT}rad)`;
            const length = Math.hypot(x - anchor, y);
            // Slack straps sag, stretched ones get thinner.
            const sag = Math.max(0, rest - length) * 1.1;
            const width = 20 * u * clamp(Math.sqrt(rest / Math.max(length, 1)), 0.5, 1);
            for (const [path, side] of [[backRef.current, 1], [frontRef.current, -1]] as const) {
                const top = anchor + side * 24 * u;
                path?.setAttribute('d', `M${top} ${-8 * u}Q${(top + x) / 2} ${y / 2 + sag} ${x} ${y}`);
                path?.setAttribute('stroke-width', String(width));
            }
        };

        const follow = (dt: number) => {
            if (!hand) return;
            // Keep the spot that was grabbed under the pointer, however the card is turned.
            const cos = Math.cos(angle), sin = Math.sin(angle);
            const wantX = hand.px - (hand.gx * cos - hand.gy * sin);
            const wantY = hand.py - (hand.gx * sin + hand.gy * cos);
            const length = Math.hypot(wantX - anchor, wantY);
            const over = length - rest;
            const reach = REACH * u;
            const give = over > 0 ? (rest + reach * (1 - Math.exp(-over / reach))) / length : 1;
            const nx = clamp(anchor + (wantX - anchor) * give, box.left, box.right);
            const ny = clamp(wantY * give, box.top, box.bottom);
            const blend = 1 - Math.exp(-dt / 0.04);
            vx += ((nx - x) / dt - vx) * blend;
            vy += ((ny - y) / dt - vy) * blend;
            x = nx;
            y = ny;
            turn(clamp((vx / u) * 0.0005, -0.5, 0.5) - Math.atan2(x - anchor, Math.max(y, rest * 0.5)) * 0.4, 90, 12, dt);
        };

        const fall = (dt: number) => {
            const length = Math.hypot(x - anchor, y) || 1;
            const stretch = length - (rest - (GRAVITY / STIFFNESS) * u);
            let ax = 0, ay = GRAVITY * u;
            if (stretch > 0) {
                const outX = (x - anchor) / length, outY = y / length;
                const pull = STIFFNESS * stretch + 5 * (vx * outX + vy * outY);
                ax -= pull * outX;
                ay -= pull * outY;
            }
            const drag = calm ? 14 : 1.6;
            vx += (ax - drag * vx) * dt;
            vy += (ay - drag * vy) * dt;
            const speed = Math.hypot(vx, vy);
            const limit = TOP_SPEED * u;
            if (speed > limit) { vx *= limit / speed; vy *= limit / speed; }
            x += vx * dt;
            y += vy * dt;

            if (x < box.left || x > box.right) {
                x = clamp(x, box.left, box.right);
                spin += (vx / u) * 0.004;
                vx *= -BOUNCE;
            }
            if (y < box.top || y > box.bottom) {
                y = clamp(y, box.top, box.bottom);
                vy *= -BOUNCE;
            }
            turn(stretch > 0 ? -Math.atan2(x - anchor, Math.max(y, rest * 0.5)) * 0.85 : 0, 70, calm ? 16 : 3.2, dt);
        };

        const turn = (target: number, stiffness: number, damping: number, dt: number) => {
            spin += ((target - angle) * stiffness - spin * damping) * dt;
            angle = clamp(angle + spin * dt, -1.2, 1.2);
        };

        const frame = (now: number) => {
            let left = Math.min(0.04, (now - last) / 1000);
            last = now;
            if (hand) {
                if (left > 0) follow(left);
            } else {
                for (; left > 0.0001; left -= 0.004) fall(Math.min(0.004, left));
            }
            const still = !hand && Math.hypot(vx, vy) < 1.5 && Math.abs(spin) < 0.01
                && Math.hypot(x - anchor, y - rest) < 0.4 && Math.abs(angle) < 0.003;
            if (still) { x = anchor; y = rest; vx = vy = angle = spin = 0; }
            draw();
            raf = still ? 0 : requestAnimationFrame(frame);
        };

        const wake = () => {
            if (raf) return;
            last = performance.now();
            raf = requestAnimationFrame(frame);
        };

        const onDown = (e: PointerEvent) => {
            if (e.button !== 0 || hand) return;
            measure();
            dragged = false;
            const own = pass.getBoundingClientRect();
            const px = e.clientX - own.left, py = e.clientY - own.top;
            const cos = Math.cos(angle), sin = Math.sin(angle);
            hand = {
                id: e.pointerId, px, py,
                gx: (px - x) * cos + (py - y) * sin,
                gy: (py - y) * cos - (px - x) * sin,
                startX: e.clientX, startY: e.clientY,
            };
            vx = vy = 0;
            wake();
        };

        const onMove = (e: PointerEvent) => {
            if (!hand || e.pointerId !== hand.id) return;
            const own = pass.getBoundingClientRect();
            hand.px = e.clientX - own.left;
            hand.py = e.clientY - own.top;
            if (!dragged && Math.hypot(e.clientX - hand.startX, e.clientY - hand.startY) > 5) {
                dragged = true;
                card.classList.add('is-held');
                // Only now, so that a plain click still lands on the links.
                if (e.isTrusted) card.setPointerCapture(e.pointerId);
            }
        };

        const onUp = (e: PointerEvent) => {
            if (!hand || e.pointerId !== hand.id) return;
            hand = null;
            card.classList.remove('is-held');
            wake();
        };

        // Letting go over the GitHub button after a throw should not open it.
        const onClick = (e: MouseEvent) => {
            if (!dragged) return;
            dragged = false;
            e.preventDefault();
            e.stopPropagation();
        };
        const stopNativeDrag = (e: Event) => e.preventDefault();

        measure();
        x = anchor;
        y = rest;
        if (!calm) {
            // Hung up a moment ago, still swinging.
            const swing = 0.32;
            x = anchor - Math.sin(swing) * rest;
            y = Math.cos(swing) * rest;
            angle = swing;
            wake();
        }
        draw();

        const resized = new ResizeObserver(() => {
            const settled = !raf;
            measure();
            if (settled) { x = anchor; y = rest; draw(); }
        });
        resized.observe(pass);
        card.addEventListener('pointerdown', onDown);
        card.addEventListener('click', onClick, true);
        card.addEventListener('dragstart', stopNativeDrag);
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
        return () => {
            cancelAnimationFrame(raf);
            resized.disconnect();
            card.removeEventListener('pointerdown', onDown);
            card.removeEventListener('click', onClick, true);
            card.removeEventListener('dragstart', stopNativeDrag);
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onUp);
        };
    }, []);

    return (
        <aside ref={passRef} className="setlist-pass">
            <div ref={strapsRef} className="setlist-lanyard" aria-hidden="true">
                <svg>
                    <path ref={backRef} className="setlist-lanyard-back" />
                    <path ref={frontRef} />
                </svg>
            </div>
            <div ref={cardRef} className="setlist-card">{children}</div>
        </aside>
    );
}
