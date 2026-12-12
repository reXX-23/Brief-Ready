import TextStep from "./text-step";

export default function NameScreen() {
  return <TextStep field="name" title="What should we call you?" label="Your full name" placeholder="Your full name" backHref="/login" nextHref="/setup/dob" />;
}
