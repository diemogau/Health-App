export function formatDate(dateStr: string, locale = 'es-AR'): string {
  return new Date(dateStr).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatDateShort(dateStr: string, locale = 'es-AR'): string {
  return new Date(dateStr).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
  });
}

export function getAge(dob: string): number {
  return Math.floor(
    (Date.now() - new Date(dob).getTime()) / (365.25 * 24 * 60 * 60 * 1000)
  );
}

export function getAgeLabel(dob?: string): string | null {
  if (!dob) return null;
  const age = getAge(dob);
  return `${age} ${age === 1 ? 'año' : 'años'}`;
}

export function capitalizeFirst(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength - 3) + '...';
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function isNormalRange(value: number, min?: number, max?: number): boolean {
  if (min === undefined && max === undefined) return true;
  if (min !== undefined && value < min) return false;
  if (max !== undefined && value > max) return false;
  return true;
}

export function getIndicatorStatus(
  value: number,
  min?: number,
  max?: number
): 'normal' | 'low' | 'high' | 'critical' {
  if (min === undefined && max === undefined) return 'normal';
  const rangeSize = (max || 0) - (min || 0);
  if (min !== undefined && value < min) {
    return value < min - rangeSize * 0.5 ? 'critical' : 'low';
  }
  if (max !== undefined && value > max) {
    return value > max + rangeSize * 0.5 ? 'critical' : 'high';
  }
  return 'normal';
}

export function generateQRData(profile: {
  full_name: string;
  blood_type: string;
  allergies: string[];
  chronic_conditions?: string[];
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
}, medications: string[]): string {
  const data = {
    n: profile.full_name,
    bt: profile.blood_type,
    al: profile.allergies,
    cc: profile.chronic_conditions || [],
    ec: profile.emergency_contact_name || '',
    ep: profile.emergency_contact_phone || '',
    med: medications,
    ts: new Date().toISOString().split('T')[0],
  };
  return JSON.stringify(data);
}
