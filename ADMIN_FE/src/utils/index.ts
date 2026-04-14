import dayjs from 'dayjs';

/** Format bytes → human readable */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

/** Format date string → Vietnamese locale */
export function formatDate(date: string | null | undefined, fmt = 'DD/MM/YYYY HH:mm'): string {
  if (!date) return '—';
  return dayjs(date).format(fmt);
}

/** Get display name for a user */
export function getUserDisplayName(user: {
  firstName?: string | null;
  lastName?: string | null;
  email: string;
}): string {
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ');
  return name || user.email;
}

/** Extract roles names from userRoles array */
export function getUserRoleNames(userRoles: { role?: { name: string } }[]): string[] {
  return userRoles
    .map((ur) => ur.role?.name)
    .filter((n): n is string => Boolean(n));
}

/** Download a blob as a file */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Export data as JSON file */
export function exportAsJson(data: unknown, filename: string): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  downloadBlob(blob, filename);
}
