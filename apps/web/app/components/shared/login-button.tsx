import { Button } from "./button";
import type { ButtonProps } from "./button";

export type LoginButtonProps = ButtonProps & { variant?: never };

export function LoginButton(props: LoginButtonProps) {
  return <Button {...props} variant="login" />;
}
