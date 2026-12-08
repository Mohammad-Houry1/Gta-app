import styles from "./Button.module.css";

export function Button({
  variant = "primary",
  size = "default",
  className,
  type = "button",
  ref,
  ...props
}) {
  const classes = [styles.button, styles[variant], styles[size], className].filter(Boolean);
  return <button {...props} className={classes.join(" ")} type={type} ref={ref} />;
}
