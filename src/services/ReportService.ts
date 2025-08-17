import { PrismaClient } from '@prisma/client';
import * as ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';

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
            const buffers: Buffer[] = [];
            const doc = new PDFDocument({ 
                margin: 40,
                size: 'A4'
            });

            doc.on('data', (chunk) => buffers.push(chunk));
            doc.on('end', () => resolve(Buffer.concat(buffers)));
            doc.on('error', reject);

            // Header
            doc.fontSize(18).fillColor('#1e40af').font('Helvetica-Bold');
            doc.text('HYPNOBOX Business Performance Studio', 40, 40);
            
            doc.fontSize(14).fillColor('#000000').font('Helvetica-Bold');
            doc.text('Relatório de Uso do Sistema', 40, 70);
            
            doc.fontSize(10).fillColor('#666666').font('Helvetica');
            doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 40, 95);
            doc.text(`Total de registros: ${data.length}`, 40, 110);

            // Table setup
            const margin = 40;
            const pageWidth = doc.page.width - (2 * margin);
            const startY = 140;
            let currentY = startY;

            const headers = ['Usuário', 'Operação', 'Data', 'Status'];
            const columnWidths = [140, 160, 140, 75]; // Total: 515px
            const rowHeight = 25;

            // Draw table header
            doc.rect(margin, currentY, pageWidth, rowHeight).fill('#1e40af');
            
            doc.fontSize(9).fillColor('white').font('Helvetica-Bold');
            let x = margin;
            headers.forEach((header, index) => {
                doc.text(header, x + 2, currentY + 6, {
                    width: columnWidths[index] - 4,
                    align: 'center',
                    ellipsis: true
                });
                x += columnWidths[index];
            });

            currentY += rowHeight;

            // Draw data rows
            doc.fillColor('#000000').font('Helvetica').fontSize(8);
            
            data.forEach((row, index) => {
                // Check if we need a new page
                if (currentY > doc.page.height - 100) {
                    doc.addPage();
                    currentY = 40;
                }

                // Alternate row colors
                if (index % 2 === 1) {
                    doc.rect(margin, currentY, pageWidth, rowHeight).fill('#f8f9fa');
                }

                const rowData = [
                    (row.user || '').substring(0, 30),
                    (row.operation || '').substring(0, 25),
                    row.timestamp || '',
                    row.status || ''
                ];

                // Draw cells
                x = margin;
                rowData.forEach((cellData, colIndex) => {
                    const align = colIndex === 3 ? 'center' : 'left';
                    doc.text(cellData, x + 2, currentY + 7, {
                        width: columnWidths[colIndex] - 4,
                        align: align,
                        height: rowHeight - 2,
                        ellipsis: true
                    });
                    x += columnWidths[colIndex];
                });

                currentY += rowHeight;
            });

            // Footer
            doc.fontSize(8).fillColor('#666666');
            doc.text('© 2025 Hypnobox Business Performance Studio', margin, doc.page.height - 25, {
                align: 'center',
                width: pageWidth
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
