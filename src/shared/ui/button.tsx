'use client';
import { Button as AriaButton, type ButtonProps } from 'react-aria-components';
import { buttonClass, type ButtonLook } from './button-class';
export function Button({ look = 'primary', wide, ...props }: Omit<ButtonProps, 'className'> & { look?: ButtonLook; wide?: boolean }) {
  return <AriaButton {...props} className={buttonClass(look, wide)} />;
}
