import Link from "next/link";
import { Button } from "../shared";
import MobileNav from "./mobile-nav";
import styles from "./navbar.module.css";

export default function NavbarActions() {
  return (
          <div className={styles.actions}>
            <Link href="/login" className={styles.loginLink}>Login</Link>
            <Button href="#client-request">Create a brief</Button>
            <MobileNav />
          </div>
  );
}
