import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { apiError } from '@/lib/apiResponse';

// GET /api/backup — Export all data as JSON
export async function GET() {
    try {
        const [accounts, categories, subCategories, members, transactions, notes, budgets, churchInfo, purposeFunds, purposeTransactions] = await Promise.all([
            prisma.account.findMany(),
            prisma.category.findMany({ orderBy: { sortOrder: 'asc' } }),
            prisma.subCategory.findMany({ orderBy: { sortOrder: 'asc' } }),
            prisma.member.findMany(),
            prisma.transaction.findMany(),
            prisma.note.findMany(),
            prisma.budget.findMany(),
            prisma.churchInfo.findFirst(),
            prisma.purposeFund.findMany({ orderBy: { sortOrder: 'asc' } }),
            prisma.purposeTransaction.findMany({ orderBy: { date: 'asc' } }),
        ]);

        const backup = {
            version: '1.2',
            exportedAt: new Date().toISOString(),
            data: {
                accounts,
                categories,
                subCategories,
                members,
                transactions,
                notes,
                budgets,
                churchInfo,
                purposeFunds,
                purposeTransactions,
            },
        };

        return new NextResponse(JSON.stringify(backup, null, 2), {
            status: 200,
            headers: {
                'Content-Type': 'application/json',
                'Content-Disposition': `attachment; filename="church-finance-backup-${new Date().toISOString().slice(0, 10)}.json"`,
            },
        });
    } catch (error) {
        return apiError('백업 내보내기에 실패했습니다', 500, error);
    }
}

// POST /api/backup — Import data from JSON backup (fully transactional)
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { data } = body;

        if (!data) {
            return apiError('올바르지 않은 백업 파일입니다', 400);
        }

        // Wrap entire import in interactive transaction for atomicity
        // If any step fails, ALL changes are rolled back (no partial data loss)
        const counts = await prisma.$transaction(async (tx) => {
            // Delete all existing data in order (respect foreign keys)
            await tx.purposeTransaction.deleteMany();
            await tx.purposeFund.deleteMany();
            await tx.transaction.deleteMany();
            await tx.budget.deleteMany();
            await tx.note.deleteMany();
            await tx.subCategory.deleteMany();
            await tx.category.deleteMany();
            await tx.member.deleteMany();
            await tx.account.deleteMany();
            await tx.churchInfo.deleteMany();

            // Re-create data in order
            if (data.accounts?.length) {
                for (const acc of data.accounts) {
                    await tx.account.create({
                        data: { id: acc.id, name: acc.name, type: acc.type || 'general' },
                    });
                }
            }

            if (data.categories?.length) {
                for (const cat of data.categories) {
                    await tx.category.create({
                        data: { id: cat.id, name: cat.name, type: cat.type, sortOrder: cat.sortOrder || 0 },
                    });
                }
            }

            if (data.subCategories?.length) {
                for (const sub of data.subCategories) {
                    await tx.subCategory.create({
                        data: { id: sub.id, name: sub.name, categoryId: sub.categoryId, sortOrder: sub.sortOrder || 0 },
                    });
                }
            }

            if (data.members?.length) {
                for (const mem of data.members) {
                    await tx.member.create({
                        data: {
                            id: mem.id,
                            name: mem.name,
                            memberType: mem.memberType || 'korean',
                            residentNumber: mem.residentNumber || '',
                            phone: mem.phone || '',
                            address: mem.address || '',
                            postalCode: mem.postalCode || '',
                            memo: mem.memo || '',
                            birthDate: mem.birthDate || '',
                            department: mem.department || '',
                            grade: mem.grade || '',
                            maritalStatus: mem.maritalStatus || '',
                            faithLevel: mem.faithLevel || '',
                            faithYears: mem.faithYears || '',
                            email: mem.email || '',
                            emergencyContact: mem.emergencyContact || '',
                            homeAddress: mem.homeAddress || '',
                            previousChurch: mem.previousChurch || '',
                            position: mem.position || '',
                            leader: mem.leader || '',
                            cell: mem.cell || '',
                            servicePreference: mem.servicePreference || '',
                            familyGroupId: mem.familyGroupId || null,
                        },
                    });
                }
            }

            if (data.transactions?.length) {
                for (const txn of data.transactions) {
                    await tx.transaction.create({
                        data: {
                            id: txn.id,
                            date: new Date(txn.date),
                            amount: txn.amount,
                            description: txn.description || '',
                            memo: txn.memo || '',
                            donorName: txn.donorName || '',
                            needsReceipt: txn.needsReceipt || false,
                            accountId: txn.accountId,
                            subCategoryId: txn.subCategoryId,
                            memberId: txn.memberId || null,
                        },
                    });
                }
            }

            if (data.notes?.length) {
                for (const note of data.notes) {
                    await tx.note.create({
                        data: {
                            id: note.id,
                            year: note.year,
                            month: note.month,
                            type: note.type,
                            content: note.content || '',
                            income: note.income || 0,
                            expense: note.expense || 0,
                        },
                    });
                }
            }

            if (data.budgets?.length) {
                for (const budget of data.budgets) {
                    await tx.budget.create({
                        data: {
                            id: budget.id,
                            year: budget.year,
                            subCategoryId: budget.subCategoryId,
                            accountId: budget.accountId,
                            amount: budget.amount || 0,
                        },
                    });
                }
            }

            if (data.churchInfo) {
                const info = data.churchInfo;
                await tx.churchInfo.create({
                    data: {
                        name: info.name || '',
                        representative: info.representative || '',
                        address: info.address || '',
                        phone: info.phone || '',
                    },
                });
            }

            if (data.purposeFunds?.length) {
                for (const fund of data.purposeFunds) {
                    await tx.purposeFund.create({
                        data: {
                            id: fund.id,
                            name: fund.name,
                            memo: fund.memo || '',
                            isReserve: fund.isReserve || false,
                            sortOrder: fund.sortOrder || 0,
                        },
                    });
                }
            }

            if (data.purposeTransactions?.length) {
                for (const pt of data.purposeTransactions) {
                    await tx.purposeTransaction.create({
                        data: {
                            id: pt.id,
                            date: new Date(pt.date),
                            type: pt.type,
                            purposeFundId: pt.purposeFundId,
                            donor: pt.donor || '',
                            detail: pt.detail || '',
                            amount: pt.amount,
                            confirmMemo: pt.confirmMemo || '',
                        },
                    });
                }
            }

            return {
                accounts: data.accounts?.length || 0,
                categories: data.categories?.length || 0,
                subCategories: data.subCategories?.length || 0,
                members: data.members?.length || 0,
                transactions: data.transactions?.length || 0,
                notes: data.notes?.length || 0,
                budgets: data.budgets?.length || 0,
                purposeFunds: data.purposeFunds?.length || 0,
                purposeTransactions: data.purposeTransactions?.length || 0,
            };
        });

        return NextResponse.json({ success: true, counts });
    } catch (error) {
        return apiError('백업 복원에 실패했습니다. 데이터가 롤백되었습니다.', 500, error);
    }
}
