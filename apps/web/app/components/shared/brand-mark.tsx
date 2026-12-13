import Image from "next/image";
import { brandImage } from "../../../lib/site";
import styles from "./brand-mark.module.css";

export default function BrandMark() {
  return (
    <span className={styles.mark} aria-hidden="true">
      <Image src={brandImage} alt="" width={1254} height={1254} sizes="112px" priority />
    </span>
  );
}
