import styles from "./Skeletons.module.css";

// Shimmering placeholders shown while crew data loads, shaped like what replaces them.
export function Bar({ width = "100%", height = 12, round = false }) {
  return (
    <span
      className={styles.bar}
      data-round={round || undefined}
      style={{ inlineSize: width, blockSize: height }}
    />
  );
}

function Loading({ label, className = "", children }) {
  return (
    <div role="status" aria-label={label} className={`${styles.group} ${className}`}>
      {children}
    </div>
  );
}

export function RosterSkeleton({ rows = 3 }) {
  return (
    <Loading label="Loading the crew">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className={styles.row}>
          <Bar width={34} height={34} round />
          <div className={styles.lines}>
            <Bar width="45%" height={13} />
            <Bar width="70%" height={10} />
          </div>
        </div>
      ))}
    </Loading>
  );
}

export function MissionSkeleton({ cards = 1 }) {
  return (
    <Loading label="Loading missions" className={styles.cards}>
      {Array.from({ length: cards }, (_, i) => (
        <div key={i} className={styles.card}>
          <Bar width="35%" height={10} />
          <Bar width="75%" height={22} />
          <Bar width="90%" height={11} />
          <Bar width="55%" height={11} />
          <Bar height={40} />
        </div>
      ))}
    </Loading>
  );
}

export function ListSkeleton({ rows = 3, label = "Loading" }) {
  return (
    <Loading label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className={styles.row}>
          <Bar width={24} height={24} round />
          <div className={styles.lines}>
            <Bar width="60%" height={13} />
            <Bar width="35%" height={10} />
          </div>
        </div>
      ))}
    </Loading>
  );
}

export function StatsSkeleton() {
  return (
    <Loading label="Loading crew stats" className={styles.stats}>
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className={styles.stat}>
          <Bar width={24} height={24} round />
          <Bar width="50%" height={26} />
          <Bar width="70%" height={9} />
        </div>
      ))}
    </Loading>
  );
}
