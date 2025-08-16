import { PrismaClient } from '@prisma/client';
import * as ExcelJS from 'exceljs';
import * as PDFDocument from 'pdfkit';
import * as PDFTable from 'pdfkit-table';

const prisma = new PrismaClient();

export class ReportService {
    async getUsageReport(page = 1, pageSize = 20) {
        const skip = (page - 1) * pageSize;
        const take = pageSize;

        const [data, total] = await prisma.$transaction([
            prisma.usageLog.findMany({
                skip,
                take,
                orderBy: {
                    timestamp: 'desc',
                },
                include: {
                    user: {
                        select: {
                            email: true,
                            username: true,
                        },
                    },
                },
            }),
            prisma.usageLog.count(),
        ]);

        return { 
            data: data.map(log => ({
                id: log.id,
                user: log.user.username || log.user.email,
                operation: log.operation,
                timestamp: log.timestamp,
                status: log.success ? 'SUCCESS' : 'FAILED',
            })),
            total,
            page,
            pageSize,
            totalPages: Math.ceil(total / pageSize),
        };
    }

    async getAllUsageData() {
        const data = await prisma.usageLog.findMany({
            orderBy: {
                timestamp: 'desc',
            },
            include: {
                user: {
                    select: {
                        email: true,
                        username: true,
                    },
                },
            },
        });

        return data.map(log => ({
            id: log.id,
            user: log.user.username || log.user.email,
            operation: log.operation,
            timestamp: new Date(log.timestamp).toLocaleString('pt-BR'),
            status: log.success ? 'SUCCESS' : 'FAILED',
        }));
    }

    async generateExcel(data: any[]) {
        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'Hypnobox Business Performance Studio';
        workbook.created = new Date();

        const worksheet = workbook.addWorksheet('Relatório de Uso');

        worksheet.columns = [
            { header: 'Usuário', key: 'user', width: 30 },
            { header: 'Operação', key: 'operation', width: 30 },
            { header: 'Data', key: 'timestamp', width: 25 },
            { header: 'Status', key: 'status', width: 15 },
        ];

        worksheet.getRow(1).font = { bold: true };

        data.forEach(row => {
            worksheet.addRow(row);
        });

        return await workbook.xlsx.writeBuffer();
    }

    async generatePdf(data: any[]): Promise<Buffer> {
        return new Promise((resolve, reject) => {
            const doc = new PDFTable();
            const buffers: any[] = [];

            doc.on('data', buffers.push.bind(buffers));
            doc.on('end', () => {
                resolve(Buffer.concat(buffers));
            });
            doc.on('error', reject);

            const table = {
                title: 'Relatório de Uso',
                headers: ['Usuário', 'Operação', 'Data', 'Status'],
                rows: data.map(row => [row.user, row.operation, row.timestamp, row.status]),
            };

            doc.table(table, { 
                prepareHeader: () => doc.font('Helvetica-Bold'),
                prepareRow: (row, i) => doc.font('Helvetica').fontSize(10),
            });

            doc.end();
        });
    }

    async exportUsageReport(format: 'pdf' | 'excel', data: any[]) {
        if (format === 'excel') {
            return this.generateExcel(data);
        }
        if (format === 'pdf') {
            return this.generatePdf(data);
        }
        throw new Error('Invalid format');
    }
}
