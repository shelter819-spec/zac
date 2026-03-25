import { PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import path from 'path';

// Determine database path
let dbPath: string;
if (process.env.DATABASE_URL) {
    dbPath = process.env.DATABASE_URL;
    if (dbPath.startsWith('file:///')) {
        dbPath = dbPath.replace('file:///', '');
    } else if (dbPath.startsWith('file:')) {
        dbPath = dbPath.replace('file:', '');
    }
} else {
    dbPath = path.resolve(process.cwd(), 'dev.db');
}

console.log('Initializing DB at:', dbPath);

const adapter = new PrismaBetterSqlite3({ url: dbPath });

const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined;
};

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

export default prisma;
