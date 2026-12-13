"use client";

import { useRef, useState } from "react";
import type { BriefCategory } from "./brief-types";
import HeroIntro from "./hero-intro";
import RequestComposer from "./request-composer";
import BriefTypePills from "./brief-type-pills";
import styles from "./hero.module.css";

export default function Hero() {
  const [category, setCategory] = useState<BriefCategory>("Website");
  const [request, setRequest] = useState("");
  const requestInputRef = useRef<HTMLTextAreaElement>(null);

  return (
    <div className={styles.hero}>
      <HeroIntro />
      <RequestComposer request={request} onRequestChange={setRequest} category={category} inputRef={requestInputRef} />
      <BriefTypePills category={category} onChange={setCategory} />
    </div>
  );
}
