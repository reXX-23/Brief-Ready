import Link from "next/link";
import styles from "./footer.module.css";

const groups = [
  { title: "Product", links: [
    { label: "Create a brief", href: "/welcome" },
    { label: "Pricing", href: "/pricing" },
    { label: "Installation", href: "/installation" },
  ] },
  { title: "Brief types", links: [
    { label: "Website brief", href: "/#brief-website" },
    { label: "App brief", href: "/#brief-app" },
    { label: "Design brief", href: "/#brief-design" },
    { label: "Campaign brief", href: "/#brief-campaign" },
  ] },
  { title: "Get started", links: [
    { label: "Getting started", href: "/getting-started" },
    { label: "Briefing checklist", href: "/briefing-checklist" },
    { label: "Add a project request", href: "/#client-request" },
    { label: "Choose your brief type", href: "/#brief-types" },
  ] },
  { title: "BriefReady", links: [
    { label: "Home", href: "/" },
    { label: "Back to top", href: "#main-content" },
  ] },
];

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <p className={styles.tagline}>Less guessing,<br />more clarity.</p>
        <nav className={styles.columns} aria-label="Footer navigation">
          {groups.map((group) => (
            <div key={group.title} className={styles.column}>
              <h2>{group.title}</h2>
              <ul>{group.links.map((link) => <li key={link.label}><Link href={link.href}>{link.label}</Link></li>)}</ul>
            </div>
          ))}
        </nav>
        <div className={styles.bottom}>
          <p>Good projects begin with good briefs.</p>
          <nav aria-label="Privacy and policies">
            <Link href="/privacy-policy">Privacy policy</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
