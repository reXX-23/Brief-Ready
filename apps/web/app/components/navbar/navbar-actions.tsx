import Link from "next/link";
import { Button } from "../shared";
import MobileNav from "./mobile-nav";
import styles from "./navbar.module.css";
import { useAuthUser } from "../../../features/auth/hooks";

export default function NavbarActions() {
  const auth = useAuthUser();
  return (
    <div className={styles.actions}>
      {!auth.isPending && (
        <Link
          href={auth.data ? "/dashboard" : "/login"}
          className={styles.loginLink}
        >
          {auth.data ? "Dashboard" : "Login"}
        </Link>
      )}
      {auth.isPending ? (
        <Button disabled shape="pill">
          Create a brief
        </Button>
      ) : (
        <Button href={auth.data ? "/dashboard" : "/welcome"} shape="pill">
          Create a brief
        </Button>
      )}
      <MobileNav />
    </div>
  );
}
