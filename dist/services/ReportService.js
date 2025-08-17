"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportService = void 0;
const client_1 = require("@prisma/client");
const ExcelJS = __importStar(require("exceljs"));
const pdfkit_1 = __importDefault(require("pdfkit"));
const prisma = new client_1.PrismaClient();
class ReportService {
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
    async generateExcel(data) {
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
    async generatePdf(data) {
        return new Promise((resolve, reject) => {
            const buffers = [];
            const doc = new pdfkit_1.default({
                margin: 40,
                size: 'A4'
            });
            doc.on('data', (chunk) => buffers.push(chunk));
            doc.on('end', () => resolve(Buffer.concat(buffers)));
            doc.on('error', reject);
            doc.fontSize(18).fillColor('#1e40af').font('Helvetica-Bold');
            doc.text('HYPNOBOX Business Performance Studio', 40, 40);
            doc.fontSize(14).fillColor('#000000').font('Helvetica-Bold');
            doc.text('Relatório de Uso do Sistema', 40, 70);
            doc.fontSize(10).fillColor('#666666').font('Helvetica');
            doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 40, 95);
            doc.text(`Total de registros: ${data.length}`, 40, 110);
            const margin = 40;
            const pageWidth = doc.page.width - (2 * margin);
            const startY = 140;
            let currentY = startY;
            const headers = ['Usuário', 'Operação', 'Data', 'Status'];
            const columnWidths = [140, 160, 140, 75];
            const rowHeight = 25;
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
            doc.fillColor('#000000').font('Helvetica').fontSize(8);
            data.forEach((row, index) => {
                if (currentY > doc.page.height - 100) {
                    doc.addPage();
                    currentY = 40;
                }
                if (index % 2 === 1) {
                    doc.rect(margin, currentY, pageWidth, rowHeight).fill('#f8f9fa');
                }
                const rowData = [
                    (row.user || '').substring(0, 30),
                    (row.operation || '').substring(0, 25),
                    row.timestamp || '',
                    row.status || ''
                ];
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
            doc.fontSize(8).fillColor('#666666');
            doc.text('© 2025 Hypnobox Business Performance Studio', margin, doc.page.height - 25, {
                align: 'center',
                width: pageWidth
            });
            doc.end();
        });
    }
    async exportUsageReport(format, data) {
        if (format === 'excel') {
            return this.generateExcel(data);
        }
        if (format === 'pdf') {
            return this.generatePdf(data);
        }
        throw new Error('Invalid format');
    }
}
exports.ReportService = ReportService;
//# sourceMappingURL=ReportService.js.map