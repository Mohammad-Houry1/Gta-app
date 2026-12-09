import { useId } from "react";
import { relationshipTier } from "./data";
import styles from "./CrewSymbols.module.css";

// Original drawings in the style of the game's bond icons: glossy hearts,
// a split heart for the lowest level, flames for the highest.
const heart =
  "M12 21.2c-.4 0-.8-.1-1.1-.4C6.6 17.5 2.2 13.9 2.2 9.1c0-3.2 2.4-5.8 5.4-5.8 1.9 0 3.4.9 4.4 2.4 1-1.5 2.5-2.4 4.4-2.4 3 0 5.4 2.6 5.4 5.8 0 4.8-4.4 8.4-8.7 11.7-.3.3-.7.4-1.1.4Z";
const crack = "M12 5.7 10.3 10l3.1 2.4-2.5 3.8 1.1 5";
const flames =
  "M3 13.6c1.6 1 2.6.2 2.7-1.7 1.6 1.6 2.5 3.8 2.3 5.9 1.3-.7 1.9-2.4 1.9-4.3 1.8 1.5 2.8 3.6 2.7 5.9 1.4-1.2 2.3-3.2 2.2-5.4 1.7 1.5 2.5 3.7 2.3 5.9 1.2-1 1.8-2.6 1.8-4.4 1 .9 1.9 1.5 3 1.2V24H3Z";
const fills = {
  strained: [
    ["0", "#c3c5f1"],
    [".45", "#9799d6"],
    ["1", "#7476bb"],
  ],
  warming: [
    ["0", "#b4bcf6"],
    [".32", "#949ee6"],
    [".62", "#c48fcc"],
    ["1", "#f8709a"],
  ],
  "in-sync": [
    ["0", "#fb9cc4"],
    [".38", "#f64188"],
    ["1", "#e0307a"],
  ],
  unbreakable: [
    ["0", "#fd9cc6"],
    [".4", "#fb3b88"],
    ["1", "#f2357f"],
  ],
};

function HeartArt({ tier }) {
  const id = useId();
  const paint = (
    <linearGradient id={`${id}f`} x1="0.2" y1="0" x2="0.8" y2="1">
      {fills[tier].map(([offset, color]) => (
        <stop key={offset} offset={offset} stopColor={color} />
      ))}
    </linearGradient>
  );
  const shine = (
    <ellipse
      cx="7.4"
      cy="7.7"
      rx="2.3"
      ry="1.4"
      transform="rotate(-38 7.4 7.7)"
      className={styles.shine}
    />
  );

  if (tier === "strained") {
    // Split down the middle along a jagged crack, halves leaning apart.
    return (
      <>
        <defs>
          {paint}
          <clipPath id={`${id}l`}>
            <path d={`${crack}V24H0V0h12Z`} />
          </clipPath>
          <clipPath id={`${id}r`}>
            <path d={`${crack}V24H24V0H12Z`} />
          </clipPath>
        </defs>
        <path d={crack} className={styles.crackGap} />
        <g className={styles.leftHalf}>
          <path d={heart} clipPath={`url(#${id}l)`} fill={`url(#${id}f)`} className={styles.rim} />
          {shine}
        </g>
        <g className={styles.rightHalf}>
          <path d={heart} clipPath={`url(#${id}r)`} fill={`url(#${id}f)`} className={styles.rim} />
        </g>
      </>
    );
  }

  return (
    <>
      <defs>
        {paint}
        <clipPath id={`${id}c`}>
          <path d={heart} />
        </clipPath>
        <linearGradient id={`${id}y`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff27a" />
          <stop offset=".55" stopColor="#ffd93a" />
          <stop offset="1" stopColor="#ffb21f" />
        </linearGradient>
      </defs>
      <path d={heart} fill={`url(#${id}f)`} className={styles.rim} />
      {tier === "unbreakable" && (
        <g clipPath={`url(#${id}c)`}>
          <path d={flames} transform="translate(0 -1.2)" className={styles.flameBack} />
          <path
            d={flames}
            transform="translate(.8 .6)"
            fill={`url(#${id}y)`}
            className={styles.flame}
          />
        </g>
      )}
      {shine}
      {tier === "warming" && <path d="M12 5.7 10.3 10l3.1 2.4-1.6 2.6" className={styles.crack} />}
      {tier === "unbreakable" && (
        <path
          d="M19.6 1.4c.2 1.3.6 1.7 1.9 1.9-1.3.2-1.7.6-1.9 1.9-.2-1.3-.6-1.7-1.9-1.9 1.3-.2 1.7-.6 1.9-1.9Z"
          className={styles.sparkle}
        />
      )}
    </>
  );
}

export function RelationshipHeart({ size = 16, score = 75 }) {
  const { id } = relationshipTier(score);
  return (
    // Keyed by score so every change remounts the icon and replays the pop.
    <svg
      key={score}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`${styles.symbol} ${styles.heart}`}
      data-tier={id}
    >
      <HeartArt tier={id} />
    </svg>
  );
}

// The game's bond pop-up icons: "+" pink heart, "+" heart on fire, "−" broken heart.
const changes = {
  positive: { plus: true, tier: "in-sync", color: "#f44a88" },
  extreme: { plus: true, tier: "unbreakable", color: "#fd9e4c" },
  negative: { plus: false, tier: "strained", color: "#a39cea" },
};

export function RelationshipChange({ kind = "positive", size = 18 }) {
  const { plus, tier, color } = changes[kind];
  return (
    <svg
      width={(size * 34) / 24}
      height={size}
      viewBox="0 0 34 24"
      aria-hidden="true"
      className={`${styles.symbol} ${styles.change}`}
      style={{ "--sign": color }}
    >
      <path
        d={
          plus
            ? "M3.4 10.4V8.3h3.2v2.1h2.1v3.2H6.6v2.1H3.4v-2.1H1.3v-3.2Z"
            : "M1.3 10.4h7.4v3.2H1.3Z"
        }
        className={styles.sign}
      />
      <g transform="translate(10 0)">
        <HeartArt tier={tier} />
      </g>
    </svg>
  );
}

const star =
  "M12 2.6 14.75 8.46l6.42.78-4.73 4.42 1.22 6.35L12 16.86l-5.66 3.15 1.22-6.35-4.73-4.42 6.42-.78Z";

export function WantedStar({ active, index = 0, size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={styles.starIcon}
      data-active={active}
      style={{ "--i": index }}
    >
      <path d={star} className={styles.star} />
    </svg>
  );
}
