"use client";

import { CalendarDays, FileText, House, LayoutGrid, ListTodo } from "lucide-react";
import { useEffect, useRef, type CSSProperties } from "react";

const tabs = [
  { id: "dashboard", label: "Beranda", Icon: House },
  { id: "schedule", label: "Jadwal", Icon: CalendarDays },
  { id: "tasks", label: "Tugas", Icon: ListTodo },
  { id: "cover", label: "Cover", Icon: FileText },
];

type Props = {
  page: string;
  modalType?: string;
  pending: number;
  busy: boolean;
  onNavigate: (page: string) => void;
  onMore: () => void;
};

export default function MobileNavigation({ page, modalType, pending, busy, onNavigate, onMore }: Props) {
  const menuOpen = modalType === "navigation";
  const activeIndex = menuOpen ? -1 : tabs.findIndex(tab => tab.id === page);
  const moreActive = activeIndex === -1;
  const indicator = useRef<HTMLSpanElement>(null);
  const style = {
    "--mobile-columns": tabs.map((_, index) => `minmax(0, ${index === activeIndex ? 2.05 : 1}fr)`).join(" "),
    "--mobile-tab-start": Math.max(0, activeIndex),
  } as CSSProperties;
  useEffect(() => {
    const pill = indicator.current;
    if (!pill) return;
    const events = ["transitionrun", "transitionend", "transitioncancel"] as const;
    function trackGlide(event: TransitionEvent) {
      if (event.propertyName === "left") pill?.toggleAttribute("data-gliding", event.type === "transitionrun");
    }
    events.forEach(event => pill.addEventListener(event, trackGlide));
    return () => events.forEach(event => pill.removeEventListener(event, trackGlide));
  }, []);

  return (
    <div className="mobile-bottom-wrap">
      <nav className="mobile-bottom-nav" aria-label="Navigasi utama ponsel" data-has-selection={!moreActive} style={style}>
        <span ref={indicator} className="nav-bubble" aria-hidden="true" />
        {tabs.map(({ id, label, Icon }, index) => (
          <button
            key={id}
            data-nav-id={id}
            className={activeIndex === index ? "mobile-nav-item selected" : "mobile-nav-item"}
            onClick={() => onNavigate(id)}
            disabled={busy}
            aria-current={page === id ? "page" : undefined}
            aria-label={id === "tasks" && pending > 0 ? `Tugas, ${pending} belum selesai` : label}
          >
            <span className="mobile-nav-icon">
              <Icon size={20} strokeWidth={1.7} aria-hidden="true" />
              {id === "tasks" && pending > 0 && <span className="mobile-task-count" aria-hidden="true">{pending > 99 ? "99+" : pending}</span>}
            </span>
            <span className="mobile-nav-label" aria-hidden="true">{label}</span>
          </button>
        ))}
      </nav>
      <button
        className={moreActive ? "mobile-nav-more selected" : "mobile-nav-more"}
        type="button"
        onClick={onMore}
        disabled={busy}
        aria-label="Semua menu lainnya"
        aria-haspopup="dialog"
        aria-expanded={menuOpen}
      >
        <LayoutGrid size={20} strokeWidth={1.7} aria-hidden="true" />
      </button>
    </div>
  );
}
