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
            {!androidApkUrl && <p>The Android APK download is not available yet. You can use BriefReady in your phone’s browser.</p>}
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
          <h2>Connect in Claude</h2>
          <p>Open Customize → Connectors, choose Add → Add custom connector, and paste the server URL above. Use OAuth, complete the BriefReady sign-in and authorization, then enable the connector from the + menu in your conversation. Organization accounts may need an owner to add the connector first. See <a href="https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp">Claude’s custom connector instructions</a> for your account’s setup options.</p>
        </section>
        <section className={styles.help}>
          <h2>Connect in ChatGPT</h2>
          <p>In ChatGPT on the web, open Plugins and choose + → Add custom MCP server. Enter BriefReady as the name and paste the server URL. Configure OAuth, complete authorization, review the discovered tools, and create the plugin. Start a new chat and select BriefReady using @. Some accounts use the legacy Apps → Create interface. Availability and permissions depend on your account and workspace; follow <a href="https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt">ChatGPT’s custom MCP instructions</a> if these controls differ.</p>
        </section>
        <section className={styles.help}>
          <h2>Try your first brief</h2>
          <p>Ask: “Use BriefReady to prepare an editable project brief for my website idea. Ask essential questions, organize the requirements into tables, and let me review before saving.” In clients that support the interactive editor, click Save to BriefReady when ready. Otherwise, review the text draft and explicitly approve saving. Follow the <Link href="/getting-started">full workflow</Link> to preview the saved brief and invite a freelancer.</p>
        </section>
        <section className={styles.help}>
          <h2>Connected, but unable to create or edit?</h2>
          <p>Check that your connection exposes prepare_brief, create_brief, and update_brief, and that you have creation or editing access in the destination workspace. If only whoami, list_briefs, and read_brief appear, the available connection is read-only. Ask the connection owner to check the deployed tools and refresh the tool list where supported.</p>
        </section>
        <section className={styles.help}>
          <h2>Prefer to start in your browser?</h2>
          <p>No installation is needed for the web app. <Link href="/welcome">Get started with BriefReady</Link> or read the <Link href="/getting-started">getting started guide</Link>.</p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
