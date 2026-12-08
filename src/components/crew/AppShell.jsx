import { useEffect, useRef } from "react";
import { BarChart3, Bell, Map, Radio, Settings, Shield, Target, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Portrait } from "./CrewUI";
import styles from "./AppShell.module.css";

const tabs = [
  { id: "crew", label: "Crew", title: "The Crew", icon: Users },
  { id: "missions", label: "Missions", title: "Missions", icon: Target },
  { id: "map", label: "Map", title: "Crew Map", icon: Map },
  { id: "radio", label: "Radio", title: "Crew Radio", icon: Radio },
  { id: "progress", label: "Progress", title: "Crew Progress", icon: BarChart3 },
  { id: "settings", label: "Settings", title: "Settings", icon: Settings },
];

export default function AppShell({ tab, onTabChange, onNotifications, onProfile, children }) {
  const content = useRef(null);
  const { title } = tabs.find(({ id }) => id === tab);

  useEffect(() => {
    content.current.scrollTop = 0;
  }, [tab]);

  return (
    <div className={styles.shell} data-screen={tab}>
      <div className="ambient-art" aria-hidden="true" />
      <header className={styles.header}>
        <div className={styles.wordmark}>
          <Shield size={22} aria-hidden="true" />
          <div>
            <strong>Day Ones</strong>
            <span>Beirut <span aria-hidden="true">·</span> Private crew</span>
          </div>
        </div>
        <div className={styles.headerActions}>
          <Button variant="ghost" size="icon" aria-label="Notifications" onClick={onNotifications}>
            <Bell size={20} aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Your profile" onClick={onProfile}>
            <Portrait />
          </Button>
        </div>
      </header>
      <main className={styles.scrollArea} ref={content}>
        <div className={styles.screen}>
          <div className={styles.heading}>
            <h1>{title}</h1>
            {tab === "crew" && (
              <div className={styles.rank}>
                <Shield size={20} aria-hidden="true" />
                <div>
                  <strong>Rank 04</strong>
                  <span>3,450 / 5,000 XP</span>
                </div>
              </div>
            )}
          </div>
          {children}
        </div>
      </main>
      <nav className={styles.nav} aria-label="Main navigation">
        {tabs.map(({ id, label, icon: Icon }) => (
          <Button
            key={id}
            variant="ghost"
            aria-current={tab === id ? "page" : undefined}
            onClick={() => onTabChange(id)}
          >
            <Icon size={18} aria-hidden="true" />
            <span>{label}</span>
          </Button>
        ))}
      </nav>
    </div>
  );
}
