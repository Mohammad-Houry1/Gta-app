import { useEffect, useRef } from "react";
import { Bell, Settings, Shield } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Portrait } from "./CrewUI";
import styles from "./AppShell.module.css";

const tabs = [
  { id: "crew", label: "Crew", title: "The Crew" },
  { id: "missions", label: "Missions", title: "Missions" },
  { id: "map", label: "Map", title: "Crew Map" },
  { id: "radio", label: "Radio", title: "Crew Radio" },
  { id: "progress", label: "Progress", title: "Crew Progress" },
];
const titles = {
  ...Object.fromEntries(tabs.map(({ id, title }) => [id, title])),
  settings: "Settings",
};

export default function AppShell({
  tab,
  onTabChange,
  onNotifications,
  onProfile,
  profileName,
  minimap,
  children,
}) {
  const content = useRef(null);
  const swipe = useRef(null);
  const index = tabs.findIndex(({ id }) => id === tab);

  // Swipes step through the tabs, like L1/R1 in the game menu.
  function step(by) {
    const next = index === -1 ? (by > 0 ? 0 : tabs.length - 1) : index + by;
    if (next >= 0 && next < tabs.length) onTabChange(tabs[next].id);
  }
  const title = titles[tab];

  useEffect(() => {
    content.current.scrollTop = 0;
  }, [tab]);

  return (
    <div className={styles.shell} data-screen={tab} data-hud={Boolean(minimap)}>
      <header className={styles.header}>
        <div className={styles.wordmark}>
          <Shield size={22} aria-hidden="true" />
          <div>
            <strong>Day Ones</strong>
            <span>
              Beirut <span aria-hidden="true">·</span> Private crew
            </span>
          </div>
        </div>
        <div className={styles.headerActions}>
          <Button variant="ghost" size="icon" aria-label="Notifications" onClick={onNotifications}>
            <Bell size={20} aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Settings"
            aria-current={tab === "settings" ? "page" : undefined}
            onClick={() => onTabChange("settings")}
          >
            <Settings size={20} aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Your profile" onClick={onProfile}>
            <Portrait name={profileName} />
          </Button>
        </div>
      </header>
      <main
        className={styles.scrollArea}
        ref={content}
        onTouchStart={(event) => {
          const touch = event.touches[0];
          swipe.current = event.target.closest("[data-no-swipe]")
            ? null
            : { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={(event) => {
          if (!swipe.current || index === -1) return;
          const touch = event.changedTouches[0];
          const dx = touch.clientX - swipe.current.x;
          const dy = touch.clientY - swipe.current.y;
          if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) step(dx < 0 ? 1 : -1);
          swipe.current = null;
        }}
      >
        <div className={styles.screen}>
          <div className={styles.heading}>
            <h1>{title}</h1>
            {tab === "crew" && (
              // HUD meter like the game's health bar: icon disc, flat bar in two
              // outlined halves.
              <div className={styles.rank}>
                <span className={styles.meterRow} aria-hidden="true">
                  <span className={styles.meterIcon}>
                    <Shield size={13} fill="currentColor" strokeWidth={0} />
                  </span>
                  <span className={styles.meter} style={{ "--fill": 3450 / 5000 }}>
                    <i />
                  </span>
                </span>
                <span className={styles.rankLabel}>
                  <strong>Rank 04</strong> 3,450 / 5,000 XP
                </span>
              </div>
            )}
          </div>
          {children}
        </div>
      </main>
      {minimap && (
        <Button
          variant="ghost"
          className={styles.minimap}
          aria-label="Open crew map"
          onClick={() => onTabChange("map")}
        >
          {minimap}
        </Button>
      )}
      <nav className={styles.tabBar} aria-label="Main navigation">
        {tabs.map(({ id, label }) => (
          <Button
            key={id}
            variant="ghost"
            className={styles.tab}
            aria-current={tab === id ? "page" : undefined}
            onClick={() => onTabChange(id)}
          >
            {label}
          </Button>
        ))}
      </nav>
    </div>
  );
}
