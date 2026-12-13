import { ROLES, type SetupData } from '@repo/core';
import type { AccountSetup } from '@/lib/api/setup';

export type SetupField = keyof SetupData;
export const setupFields: SetupField[] = ['name', 'dob', 'role', 'workspace'];

export function setupProfileData(profile: AccountSetup): SetupData {
  return {
    name: profile.name,
    dob: profile.dob ?? '',
    role: profile.role ?? '',
    workspace: profile.workspace ?? '',
  };
}

export function isValidSetupDob(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    year >= 1900 &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date <= new Date()
  );
}

export function setupFieldError(field: SetupField, value: string): string {
  if (field === 'name')
    return !value.trim() || value.trim().length > 80 ? 'Enter a name with 1 to 80 characters.' : '';
  if (field === 'workspace')
    return !value.trim() || value.trim().length > 80
      ? 'Enter a workspace name with 1 to 80 characters.'
      : '';
  if (field === 'dob')
    return isValidSetupDob(value) ? '' : 'Select a valid date of birth that is not in the future.';
  return ROLES.some((role) => role.label === value) ? '' : 'Choose your role to continue.';
}

export function nextSetupRoute(data: SetupData) {
  if (setupFieldError('name', data.name)) return '/(setup)/name' as const;
  if (setupFieldError('dob', data.dob)) return '/(setup)/dob' as const;
  if (setupFieldError('role', data.role)) return '/(setup)/role' as const;
  // All fields saved but not completed: review the final step before finishing.
  return '/(setup)/workspace' as const;
}
