/**
 * Date and timezone helper utilities
 */

/**
 * Get current date in a specific timezone
 */
export function getCurrentDateInTimezone(timezone: string): Date {
  const now = new Date();
  return new Date(
    now.toLocaleString('en-US', {
      timeZone: timezone,
    })
  );
}

/**
 * Get current hour in a specific timezone
 */
export function getCurrentHourInTimezone(timezone: string): Date {
  return getCurrentDateInTimezone(timezone);
}

/**
 * Get start of next hour in timezone
 */
export function getStartOfNextHourInTimezone(timezone: string): Date {
  const currentHour = getCurrentHourInTimezone(timezone);
  const nextHour = new Date(currentHour);
  nextHour.setHours(nextHour.getHours() + 1, 0, 0, 0);
  return nextHour;
}

/**
 * Get start of next day in timezone
 */
export function getStartOfNextDayInTimezone(timezone: string): Date {
  const currentDay = getCurrentDateInTimezone(timezone);
  const nextDay = new Date(currentDay);
  nextDay.setDate(nextDay.getDate() + 1);
  nextDay.setHours(0, 0, 0, 0);
  return nextDay;
}

/**
 * Get start of next week in timezone
 */
export function getStartOfNextWeekInTimezone(timezone: string): Date {
  const currentDay = getCurrentDateInTimezone(timezone);
  const nextWeek = new Date(currentDay);
  const dayOfWeek = nextWeek.getDay();
  const daysUntilSunday = 7 - dayOfWeek;
  nextWeek.setDate(nextWeek.getDate() + daysUntilSunday);
  nextWeek.setHours(0, 0, 0, 0);
  return nextWeek;
}

/**
 * Get start of next month in timezone
 */
export function getStartOfNextMonthInTimezone(timezone: string): Date {
  const currentDay = getCurrentDateInTimezone(timezone);
  const nextMonth = new Date(currentDay);
  nextMonth.setMonth(nextMonth.getMonth() + 1, 1);
  nextMonth.setHours(0, 0, 0, 0);
  return nextMonth;
}

/**
 * Get start of next year in timezone
 */
export function getStartOfNextYearInTimezone(timezone: string): Date {
  const currentDay = getCurrentDateInTimezone(timezone);
  const nextYear = new Date(currentDay);
  nextYear.setFullYear(nextYear.getFullYear() + 1, 0, 1);
  nextYear.setHours(0, 0, 0, 0);
  return nextYear;
}

/**
 * Check if date is last day of year
 */
export function isLastDayOfYear(date: Date): boolean {
  const year = date.getFullYear();
  const lastDay = new Date(year, 11, 31);
  return date.getDate() === lastDay.getDate() && date.getMonth() === lastDay.getMonth();
}

/**
 * Check if date is last day of month
 */
export function isLastDayOfMonth(date: Date): boolean {
  const nextDay = new Date(date);
  nextDay.setDate(nextDay.getDate() + 1);
  return nextDay.getDate() === 1;
}

/**
 * Check if date is Sunday (last day of week)
 */
export function isSunday(date: Date): boolean {
  return date.getDay() === 0;
}

/**
 * Check if within last 20 minutes of hour
 */
export function isLastTwentyMinutesOfHour(date: Date): boolean {
  const minutes = date.getMinutes();
  return minutes >= 40;
}

/**
 * Check if within first 10 minutes of hour
 */
export function isFirstTenMinutesOfHour(date: Date): boolean {
  const minutes = date.getMinutes();
  return minutes <= 10;
}

/**
 * Check if last hour of day (23:00)
 */
export function isLastHourOfDay(date: Date): boolean {
  return date.getHours() === 23;
}

/**
 * Check if first hour of day (00:00)
 */
export function isFirstHourOfDay(date: Date): boolean {
  return date.getHours() === 0;
}

/**
 * Add days to a date
 */
export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/**
 * Add hours to a date
 */
export function addHours(date: Date, hours: number): Date {
  const result = new Date(date);
  result.setHours(result.getHours() + hours);
  return result;
}

/**
 * Get human-readable distance of time in words
 * Similar to Rails ActionView::Helpers::DateHelper#distance_of_time_in_words
 * Returns strings like "2 days", "3 hours", "1 minute", etc.
 */
export function distanceOfTimeInWords(from: Date, to: Date): string {
  const diffMs = Math.abs(to.getTime() - from.getTime());
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);
  const diffMonths = Math.floor(diffDays / 30);
  const diffYears = Math.floor(diffDays / 365);

  if (diffSeconds < 30) {
    return 'half a minute';
  } else if (diffSeconds < 60) {
    return `${diffSeconds} second${diffSeconds !== 1 ? 's' : ''}`;
  } else if (diffMinutes < 60) {
    return `${diffMinutes} minute${diffMinutes !== 1 ? 's' : ''}`;
  } else if (diffHours < 24) {
    return `about ${diffHours} hour${diffHours !== 1 ? 's' : ''}`;
  } else if (diffDays < 30) {
    return `${diffDays} day${diffDays !== 1 ? 's' : ''}`;
  } else if (diffMonths < 12) {
    return `about ${diffMonths} month${diffMonths !== 1 ? 's' : ''}`;
  } else {
    return `about ${diffYears} year${diffYears !== 1 ? 's' : ''}`;
  }
}

