/**
 * Format a number as Korean Won (KRW)
 */
export function formatKRW(amount: number): string {
    return new Intl.NumberFormat('ko-KR', {
        style: 'currency',
        currency: 'KRW',
        maximumFractionDigits: 0,
    }).format(amount);
}

/**
 * Format a number with comma separators (no currency symbol)
 */
export function formatNumber(amount: number): string {
    return new Intl.NumberFormat('ko-KR').format(amount);
}

/**
 * Format date as YYYY-MM-DD
 */
export function formatDate(date: Date | string): string {
    const d = new Date(date);
    return d.toISOString().split('T')[0];
}

/**
 * Format date as YYYY년 MM월
 */
export function formatMonthYear(date: Date): string {
    return `${date.getFullYear()}년 ${String(date.getMonth() + 1).padStart(2, '0')}월`;
}

/**
 * Get start and end of a fiscal month (15th ~ 14th)
 * 회계월 기준: N월 = (N-1)월 15일 ~ N월 14일
 * 예: 1월 = 전년 12월 15일 ~ 1월 14일
 *     2월 = 1월 15일 ~ 2월 14일
 */
export function getMonthRange(year: number, month: number) {
    let startYear = year;
    let startMonth = month - 1; // previous calendar month
    if (startMonth === 0) {
        startMonth = 12;
        startYear = year - 1;
    }
    const start = new Date(startYear, startMonth - 1, 15, 0, 0, 0, 0);
    const end = new Date(year, month - 1, 14, 23, 59, 59, 999);
    return { start, end };
}

/**
 * Get the fiscal month (1-12) for a given date
 * 회계월 판단: 15일 이후면 다음 달, 14일 이전이면 해당 달
 * 예: 1월 15일 → 2월, 1월 14일 → 1월
 */
export function getFiscalMonth(date: Date): { year: number; month: number } {
    const d = new Date(date);
    const day = d.getDate();
    const calMonth = d.getMonth() + 1; // 1-12
    const calYear = d.getFullYear();

    if (day >= 15) {
        // 15일 이후 → 다음 회계월
        if (calMonth === 12) {
            return { year: calYear + 1, month: 1 };
        }
        return { year: calYear, month: calMonth + 1 };
    } else {
        // 1~14일 → 해당 회계월
        return { year: calYear, month: calMonth };
    }
}

/**
 * Format fiscal month label with date range
 * 예: "2월 (1/15~2/14)"
 */
export function formatFiscalMonthLabel(year: number, month: number): string {
    let startMonth = month - 1;
    let startYear = year;
    if (startMonth === 0) {
        startMonth = 12;
        startYear = year - 1;
    }
    const startLabel = startYear !== year
        ? `${startYear % 100}/${startMonth}/15`
        : `${startMonth}/15`;
    return `${month}월 (${startLabel}~${month}/14)`;
}

/**
 * CN utility for conditional class names
 */
export function cn(...classes: (string | undefined | null | false)[]): string {
    return classes.filter(Boolean).join(' ');
}
