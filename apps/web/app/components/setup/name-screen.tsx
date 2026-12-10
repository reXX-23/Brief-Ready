import TextStep from "./text-step";

export default function NameScreen() {
  return <TextStep field="name" step={1} title="What should we call you?" description="Let’s make BriefReady feel a little more like you." label="Your full name" placeholder="Your full name" backHref="/otp" nextHref="/setup/dob" />;
}
