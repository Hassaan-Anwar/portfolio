'use client';
import type { CSSProperties } from 'react';
import Image from 'next/image';
import type { InfoItem } from '@/data/info';

interface InfoPanelProps {
    item: InfoItem;
}

/** Black or white lettering, whichever reads better on the record's colour. */
function inkOn(hex: string) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return r * 0.299 + g * 0.587 + b * 0.114 > 115 ? '#0f1012' : '#ffffff';
}

const realLink = (url?: string) => (url && url !== '#' ? url : undefined);

/** A handwritten setlist taped to the stage floor, with a backstage pass hanging beside it. */
export default function Setlist({ item }: InfoPanelProps) {
    const title = 'title' in item ? item.title : item.company;
    const subtitle = 'subtitle' in item ? item.subtitle : item.role;
    const year = 'year' in item ? item.year : item.period;
    const githubHref = realLink('githubUrl' in item ? item.githubUrl : undefined);
    const liveHref = realLink('liveUrl' in item ? item.liveUrl : undefined);

    const text = item.longDescription || item.description;
    const notes = (Array.isArray(text) ? text : [text]).map((note) => note.replaceAll('**', ''));
    const sets = item.setlistData?.sets ?? [];

    return (
        <article
            className="setlist"
            style={{
                '--tape': item.color,
                '--tape-ink': inkOn(item.color),
                '--title-length': title.length,
            } as CSSProperties}
        >
            <div className="setlist-stage">
                <div className="setlist-paper">
                    <i className="setlist-tape" />
                    <i className="setlist-tape" />
                    <i className="setlist-tape" />

                    <h1 className="setlist-title">{title}</h1>

                    {notes.map((note, i) => (
                        <section key={i} className="setlist-set">
                            {sets[i] && (
                                <div>
                                    <h2>{sets[i].name}</h2>
                                    <ul>
                                        {sets[i].songs.map((song) => <li key={song}>{song}</li>)}
                                    </ul>
                                </div>
                            )}
                            <p>{note}</p>
                        </section>
                    ))}
                </div>

                <aside className="setlist-pass" key={item.id}>
                    <svg className="setlist-lanyard" viewBox="0 0 80 130" preserveAspectRatio="none" aria-hidden="true">
                        <path className="setlist-lanyard-back" d="M54 0h20L50 130H30z" />
                        <path d="M6 0h20l24 130H30z" />
                    </svg>
                    <div className="setlist-card">
                        <div className="setlist-access">All<br />Access</div>
                        {item.imageSrc && (
                            <div className="setlist-photo">
                                <Image src={item.imageSrc} alt={`${title} preview`} fill loading="eager" sizes="(max-width: 768px) 260px, 320px" className="object-cover" />
                            </div>
                        )}
                        <p>{subtitle}, {year}</p>
                        {liveHref && <a href={liveHref} target="_blank" rel="noopener noreferrer">Open the demo</a>}
                        {githubHref && <a href={githubHref} target="_blank" rel="noopener noreferrer">See it on GitHub</a>}
                    </div>
                </aside>
            </div>
        </article>
    );
}
