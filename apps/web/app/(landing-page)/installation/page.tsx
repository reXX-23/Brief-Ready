import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "../../components/navbar";
import Footer from "../../components/footer";
import Icon from "../../components/shared/icons";
import { androidApkUrl } from "../../../lib/installation";
import CopyServerButton from "./copy-server-button";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Installation",
  description: "Connect BriefReady to your MCP client or get started with the Android app. Find the MCP server URL and Android installation steps.",
  alternates: { canonical: "/installation" },
  robots: { index: true, follow: true },
};

export default function InstallationPage() {
  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#main-content">Skip to content</a>
      <Navbar />
      <main id="main-content" className={styles.content} tabIndex={-1}>
        <header className={styles.intro}>
          <h1>Your briefs. Where you work.</h1>
          <p>Connect BriefReady to your AI tools or take your projects with you on Android.</p>
        </header>
        <div className={styles.options}>
          <section className={styles.option} aria-labelledby="mcp-heading">
            <span className={styles.label}>For your AI workflow</span>
            <h2 id="mcp-heading">MCP server</h2>
            <p>Bring your project briefs into the AI tools you already use. Connect your account and keep the context close to the conversation.</p>
            <div className={styles.actionArea}>
              <span className={styles.fieldLabel}>Server URL</span>
              <CopyServerButton />
            </div>
            <div className={styles.steps}>
              <h3>Connect in three steps</h3>
              <ol>
                <li>Open your MCP client and add a remote server named BriefReady.</li>
                <li>Paste the server URL and use Streamable HTTP with OAuth authentication.</li>
                <li>Sign in to BriefReady, review the permissions, and authorize the connection.</li>
              </ol>
            </div>
          </section>
          <section className={styles.option} aria-labelledby="android-heading">
            <span className={styles.label}>For your Android phone</span>
            <h2 id="android-heading">Android app</h2>
            <p>A good idea can happen anywhere. Capture a client request on your phone and give your next project a clearer starting point.</p>
            <div className={styles.actionArea}>
              {androidApkUrl ? (
                <a href={androidApkUrl} className={styles.downloadButton} download><Icon name="download" size={20} />Download APK</a>
              ) : (
                <button type="button" className={styles.downloadButton} disabled><Icon name="download" size={20} />Download APK</button>
              )}
            </div>
            <div className={styles.steps}>
              <h3>Install in three steps</h3>
              <ol>
                <li>Download the official BriefReady APK to your phone.</li>
                <li>Open the file and follow the Android installation prompts.</li>
                <li>Launch BriefReady, sign in, and complete your workspace setup when prompted.</li>
              </ol>
            </div>
          </section>
        </div>
        <section className={styles.help}>
          <h2>Prefer to start in your browser?</h2>
          <p>No installation is needed for the web app. <Link href="/welcome">Get started with BriefReady</Link> or read the <Link href="/getting-started">getting started guide</Link>.</p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
