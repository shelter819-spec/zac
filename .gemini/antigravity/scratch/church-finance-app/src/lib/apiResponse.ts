import { NextResponse } from 'next/server';

/**
 * Standard API success response
 */
export function apiSuccess<T>(data: T, status = 200) {
    return NextResponse.json(data, { status });
}

/**
 * Standard API error response
 * Logs the error server-side and returns a safe message to the client
 */
export function apiError(message: string, status = 500, error?: unknown) {
    if (error) {
        console.error(`[API Error] ${message}:`, error);
    }
    return NextResponse.json({ error: message }, { status });
}
