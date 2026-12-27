'use client';

import { useEffect, useRef } from 'react';
import { onAudioFrame, prefersReducedMotion } from '@/lib/audioReactive';
import { useMusicStore } from '@/store/musicStore';

export default function CosmicRainCanvas() {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;

        let width = canvas.width = window.innerWidth;
        let height = canvas.height = window.innerHeight;
        const calm = prefersReducedMotion();
        let lastMeteor = 0;

        // Cozy deep space indigo/midnight blue
        const makeBackground = () => {
            const gradient = ctx.createLinearGradient(0, 0, 0, height);
            gradient.addColorStop(0, '#0a0514');
            gradient.addColorStop(0.5, '#120b24');
            gradient.addColorStop(1, '#0b0818');
            return gradient;
        };
        let background = makeBackground();

        // --- Rain Particles ---
        const rainCount = Math.floor((width * height) / 10000);
        const rain: { x: number, y: number, length: number, speed: number, alpha: number }[] = [];
        for (let i = 0; i < rainCount; i++) {
            rain.push({
                x: Math.random() * width,
                y: Math.random() * height,
                length: Math.random() * 8 + 4,
                speed: Math.random() * 2 + 1,
                alpha: Math.random() * 0.3 + 0.1
            });
        }

        // --- Meteors ---
        const meteors: { x: number, y: number, length: number, speed: number, alpha: number, active: boolean, size: number }[] = [];
        for (let i = 0; i < 3; i++) {
            meteors.push({ x: 0, y: 0, length: 0, speed: 0, alpha: 0, active: false, size: Math.random() * 1.5 + 0.5 });
        }

        const stopListening = onAudioFrame(({ energy, treble, beat, kick }) => {
            const push = calm ? 0 : energy;
            const tint = useMusicStore.getState().activeColor;

            ctx.fillStyle = background;
            ctx.fillRect(0, 0, width, height);

            // Draw Rain (slow when quiet, harder as the song gets louder)
            for (let i = 0; i < rain.length; i++) {
                const r = rain[i];
                ctx.beginPath();
                ctx.moveTo(r.x, r.y);
                ctx.lineTo(r.x, r.y + r.length * (1 + push * 1.8));
                // Every third drop catches the light of the record that is playing
                ctx.strokeStyle = i % 3 === 0 ? tint : 'rgb(160, 180, 255)';
                ctx.globalAlpha = Math.min(0.85, r.alpha * (1 + (calm ? 0 : treble * 0.8 + beat * 0.6)));
                ctx.lineWidth = 1;
                ctx.stroke();

                r.y += r.speed * (0.8 + push * 2.6);
                if (r.y > height) {
                    r.y = -r.length;
                    r.x = Math.random() * width;
                }
            }

            ctx.globalAlpha = 1;

            // Draw Meteors. A kick can call one in, at most every 2.5 seconds.
            const now = performance.now();
            let summon = kick && !calm && now - lastMeteor > 2500;
            for (let i = 0; i < meteors.length; i++) {
                const m = meteors[i];
                if (m.active) {
                    ctx.beginPath();
                    ctx.moveTo(m.x, m.y);
                    // Diagonal trajectory
                    const endX = m.x + m.length; // tail trails behind the down-left travel
                    const endY = m.y - m.length;
                    ctx.lineTo(endX, endY);

                    // Meteor gradient
                    const grad = ctx.createLinearGradient(m.x, m.y, endX, endY);
                    grad.addColorStop(0, `rgba(255, 255, 255, ${m.alpha})`);
                    grad.addColorStop(1, `rgba(255, 255, 255, 0)`);

                    ctx.strokeStyle = grad;
                    ctx.lineWidth = m.size;
                    ctx.stroke();

                    // Movement
                    m.x -= m.speed;
                    m.y += m.speed; // diagonal fall
                    m.alpha -= 0.005; // fade out slowly

                    if (m.alpha <= 0 || m.x < 0 || m.y > height) {
                        m.active = false;
                    }
                } else {
                    // Randomly spawn meteor
                    if (summon || Math.random() < 0.0008) {
                        summon = false;
                        lastMeteor = now;
                        m.active = true;
                        m.x = Math.random() * width * 1.5;
                        m.y = -50;
                        m.length = Math.random() * 150 + 50;
                        m.speed = Math.random() * 6 + 4;
                        m.alpha = Math.random() * 0.5 + 0.3;
                    }
                }
            }

        });

        // Handle Resize
        const handleResize = () => {
            width = canvas.width = window.innerWidth;
            height = canvas.height = window.innerHeight;
            background = makeBackground();
        };
        window.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
            stopListening();
        };
    }, []);

    return (
        <canvas
            ref={canvasRef}
            style={{
                position: 'fixed',
                top: 0,
                left: 0,
                width: '100vw',
                height: '100vh',
                zIndex: -1,
                pointerEvents: 'none'
            }}
        />
    );
}
