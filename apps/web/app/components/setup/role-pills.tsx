import { ROLES } from "./role-options";
import styles from "./setup.module.css";

export default function RolePills({ value, onChange, disabled }: { value: string; onChange: (role: string) => void; disabled?: boolean }) {
  return (
    <fieldset className={styles.roleFieldset} disabled={disabled}>
      <legend className={styles.srOnly}>Your role</legend>
      <div className={styles.roles}>
        {ROLES.map(({ label, emoji }) => (
          <label className={styles.roleOption} key={label}>
            <input className={styles.srOnly} type="radio" name="role" value={label} checked={value === label} onChange={() => onChange(label)} required />
            <span className={styles.roleEmoji} aria-hidden="true">{emoji}</span>
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
