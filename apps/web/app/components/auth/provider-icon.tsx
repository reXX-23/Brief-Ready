type Provider = "google" | "email" | "apple";

export default function ProviderIcon({ provider }: { provider: Provider }) {
  if (provider === "email") {
    return <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H4Zm0 2 8 5 8-5v2l-8 5-8-5V7Z" /></svg>;
  }
  if (provider === "apple") {
    return <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.05 12.54c.03 3.21 2.82 4.28 2.85 4.29-.02.08-.45 1.53-1.47 3.03-.89 1.3-1.81 2.6-3.26 2.62-1.42.03-1.88-.85-3.51-.85-1.62 0-2.13.83-3.48.88-1.4.05-2.47-1.41-3.37-2.7-1.83-2.65-3.22-7.49-1.34-10.76a5.24 5.24 0 0 1 4.44-2.68c1.39-.03 2.7.94 3.54.94.84 0 2.42-1.16 4.07-.99.69.03 2.64.28 3.89 2.11-.1.06-2.32 1.35-2.29 4.11ZM14.37 4.56c.75-.91 1.26-2.16 1.12-3.41-1.08.04-2.38.72-3.15 1.63-.7.81-1.31 2.11-1.15 3.35 1.2.09 2.42-.61 3.18-1.57Z" /></svg>;
  }
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.6 12.2c0-.7-.1-1.4-.2-2.1H12v4h5.4a4.6 4.6 0 0 1-2 3v2.6h3.3c1.9-1.7 2.9-4.3 2.9-7.5ZM12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.6a6 6 0 0 1-9-3.1H3v2.7A10 10 0 0 0 12 22ZM6.4 13.9a6 6 0 0 1 0-3.8V7.4H3a10 10 0 0 0 0 9.2l3.4-2.7ZM12 6a5.4 5.4 0 0 1 3.8 1.5l2.8-2.8A9.6 9.6 0 0 0 12 2a10 10 0 0 0-9 5.4l3.4 2.7A6 6 0 0 1 12 6Z" /></svg>;
}
