'use client';

import { INDEX_KEY, RECORDS, SECTION_NAMES, SECTIONS } from '@/data/sections';
import { useMusicStore } from '@/store/musicStore';

/**
 * Record-shop dividers down the edge of the closed shelf. The one you are in sticks out in
 * the colour of the record, with a dot per record. Pressing it opens the shelf; pressing
 * another one jumps there.
 */
export default function SectionTabs({ onOpen, onJump }: { onOpen: () => void; onJump: () => void }) {
    const store = useMusicStore();

    return (
        <nav className="section-tabs" aria-label="Sections">
            {SECTIONS.map((section) => {
                const current = section === store.activeSection;
                const index = store[INDEX_KEY[section]];
                return (
                    <button
                        key={section}
                        type="button"
                        className="section-tab"
                        aria-current={current || undefined}
                        style={{ flexGrow: 1.35 + RECORDS[section].length * 0.12, background: current ? store.activeColor : undefined }}
                        onClick={() => {
                            if (current) {
                                onOpen();
                            } else {
                                onJump();
                                store.playRecord(section, 0);
                            }
                        }}
                    >
                        <span className="section-tab-name">{SECTION_NAMES[section]}</span>
                        <span className="section-tab-dots" aria-hidden>
                            {RECORDS[section].map((record, i) => (
                                <i key={record.vinylLabel} className={current && i === index ? 'is-on' : undefined} />
                            ))}
                        </span>
                    </button>
                );
            })}
        </nav>
    );
}
