"use client";

import { useEffect, useState } from "react";
import type { ComponentProps } from "react";

const examples: Record<string, readonly string[]> = {
  Website: ["An online store for my handmade goods...", "A portfolio website that feels like my brand..."],
  App: ["A reporting dashboard with charts for my business...", "An app for booking appointments and paying online..."],
  Design: ["A fresh brand identity for my new business.", "A clean, welcoming design for our landing page."],
  Campaign: ["A launch campaign for our next product.", "A social campaign to introduce our new brand."],
};

type TypingRequestInputProps = Omit<ComponentProps<"textarea">, "placeholder"> & { category: string };

export default function TypingRequestInput({ category, value, onFocus, onBlur, ...props }: TypingRequestInputProps) {
  const [focused, setFocused] = useState(false);
  const [typing, setTyping] = useState({ category: "", text: "" });
  const enabled = !value && !focused;
  const fallback = `Describe your ${category.toLowerCase()} project. Let’s make it clear.`;

  useEffect(() => {
    if (!enabled) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const messages = examples[category] ?? ["Tell us about your next project."];
    let messageIndex = 0;
    let position = 0;
    let deleting = false;
    let pauseTicks = 9;

    const timer = setInterval(() => {
      if (motion.matches) return;
      if (pauseTicks > 0) {
        pauseTicks -= 1;
        return;
      }
      const message = messages[messageIndex] ?? "Tell us about your next project.";
      position += deleting ? -1 : 1;
      setTyping({ category, text: message.slice(0, position) });
      if (position === message.length) {
        deleting = true;
        pauseTicks = 40;
      } else if (position === 0) {
        deleting = false;
        messageIndex = (messageIndex + 1) % messages.length;
        pauseTicks = 8;
      }
    }, 55);
    return () => clearInterval(timer);
  }, [category, enabled]);

  return (
    <textarea
      {...props}
      value={value}
      placeholder={enabled && typing.category === category ? typing.text || " " : fallback}
      onFocus={(event) => { setFocused(true); onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); onBlur?.(event); }}
    />
  );
}
