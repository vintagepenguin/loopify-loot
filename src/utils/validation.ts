/**
 * Validation helper utilities
 */

/**
 * Format username (downcase and truncate)
 */
export function formatUsername(username: string): string {
  return username.toLowerCase().trim();
}

/**
 * Truncate string to max length
 */
export function truncateString(value: string, maxLength: number): string {
  if (!value) return value;
  if (value.length <= maxLength) return value;
  return value.substring(0, maxLength);
}

/**
 * Validate email format
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Parameterize string (convert to URL-friendly format)
 * Similar to Rails String#parameterize
 */
export function parameterize(str: string): string {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '') // Remove special characters
    .replace(/[\s_-]+/g, '-') // Replace spaces/underscores with hyphens
    .replace(/^-+|-+$/g, ''); // Remove leading/trailing hyphens
}

