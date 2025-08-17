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
exports.ReportsController = void 0;
const logger_1 = __importDefault(require("../utils/logger"));
const permissions_1 = require("../middleware/permissions");
const ExcelJS = __importStar(require("exceljs"));
const pdfkit_1 = __importDefault(require("pdfkit"));
class ReportsController {
    constructor() {
        this.getUsageMetrics = async (req, res) => {
            try {
                const { dateFrom, dateTo, operation } = req.query;
                const userId = req.user?.userId;
                if (!userId) {
                    const response = {
                        success: false,
                        message: 'Usuário não autenticado',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(401).json(response);
                    return;
                }
                const prisma = req.tenantDb;
                const whereClause = { userId };
                if (dateFrom || dateTo) {
                    whereClause.timestamp = {};
                    if (dateFrom) {
                        const startDate = new Date(`${dateFrom}T00:00:00`);
                        whereClause.timestamp.gte = startDate;
                    }
                    if (dateTo) {
                        const endDate = new Date(`${dateTo}T23:59:59.999`);
                        whereClause.timestamp.lte = endDate;
                    }
                }
                if (operation) {
                    whereClause.operation = operation;
                }
                const [usageLogs, imageGenerations] = await Promise.all([
                    prisma.usageLog.findMany({
                        where: whereClause,
                    }),
                    prisma.imageGeneration.findMany({
                        where: {
                            userId,
                            createdAt: whereClause.timestamp || undefined,
                        },
                        include: {
                            generatedImages: true,
                        },
                    }),
                ]);
                const totalOperations = usageLogs.length;
                const successfulOperations = usageLogs.filter(log => log.success).length;
                const successRate = totalOperations > 0 ? (successfulOperations / totalOperations) * 100 : 0;
                const totalRealCost = usageLogs.reduce((sum, log) => sum + (Number(log.realCost) || 0), 0);
                const totalCustomerCost = usageLogs.reduce((sum, log) => sum + (Number(log.customerCost) || 0), 0);
                const totalProfit = usageLogs.reduce((sum, log) => sum + (Number(log.profit) || 0), 0);
                const avgProfitMargin = usageLogs.length > 0
                    ? usageLogs.reduce((sum, log) => sum + (Number(log.profitMargin) || 0), 0) / usageLogs.length
                    : 0;
                const totalImages = imageGenerations.reduce((sum, gen) => sum + gen.generatedImages.length, 0);
                const successfulImages = imageGenerations.reduce((sum, gen) => sum + gen.generatedImages.filter(img => img.success).length, 0);
                const avgProcessingTime = usageLogs.length > 0
                    ? usageLogs.reduce((sum, log) => sum + (log.processing_time || 0), 0) / usageLogs.length
                    : 0;
                const allMetrics = {
                    totalOperations,
                    successfulOperations,
                    successRate,
                    totalRealCost: Number(totalRealCost.toFixed(4)),
                    totalCustomerCost: Number(totalCustomerCost.toFixed(4)),
                    totalProfit: Number(totalProfit.toFixed(4)),
                    profitMargin: totalCustomerCost > 0 ? Number(((totalProfit / totalCustomerCost) * 100).toFixed(2)) : 0,
                    avgProfitMargin: Number(avgProfitMargin.toFixed(2)),
                    totalImages,
                    successfulImages,
                    imageSuccessRate: totalImages > 0 ? (successfulImages / totalImages) * 100 : 0,
                    avgProcessingTime: avgProcessingTime / 1000,
                };
                const metrics = (0, permissions_1.filterMetrics)(allMetrics, req.user.role);
                const response = {
                    success: true,
                    data: metrics,
                    message: 'Métricas carregadas com sucesso',
                    timestamp: new Date().toISOString(),
                };
                res.json(response);
                logger_1.default.debug('Usage metrics retrieved', {
                    userId,
                    metrics,
                    filters: { dateFrom, dateTo, operation },
                    service: 'reports',
                });
            }
            catch (error) {
                logger_1.default.error('Error getting usage metrics:', error);
                const response = {
                    success: false,
                    message: 'Erro ao carregar métricas de uso',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    timestamp: new Date().toISOString(),
                };
                res.status(500).json(response);
            }
        };
        this.getUsageReport = async (req, res) => {
            try {
                const { page = '1', pageSize = '15', dateFrom, dateTo, operation } = req.query;
                const userId = req.user?.userId;
                const pageNum = parseInt(page, 10);
                const pageSizeNum = parseInt(pageSize, 10);
                const skip = (pageNum - 1) * pageSizeNum;
                if (!userId) {
                    const response = {
                        success: false,
                        message: 'Usuário não autenticado',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(401).json(response);
                    return;
                }
                const prisma = req.tenantDb;
                const whereClause = { userId };
                if (dateFrom || dateTo) {
                    whereClause.timestamp = {};
                    if (dateFrom) {
                        const startDate = new Date(`${dateFrom}T00:00:00`);
                        whereClause.timestamp.gte = startDate;
                    }
                    if (dateTo) {
                        const endDate = new Date(`${dateTo}T23:59:59.999`);
                        whereClause.timestamp.lte = endDate;
                    }
                }
                if (operation) {
                    whereClause.operation = operation;
                }
                const [total, usageLogs] = await Promise.all([
                    prisma.usageLog.count({ where: whereClause }),
                    prisma.usageLog.findMany({
                        where: whereClause,
                        orderBy: { timestamp: 'desc' },
                        skip,
                        take: pageSizeNum,
                        include: {
                            user: {
                                select: {
                                    username: true,
                                    email: true,
                                },
                            },
                        },
                    }),
                ]);
                const rawFormattedData = usageLogs.map(log => {
                    let quantity = null;
                    if (log.operation === 'generateImagesBatch' && log.metadata) {
                        try {
                            const metadata = typeof log.metadata === 'string'
                                ? JSON.parse(log.metadata)
                                : log.metadata;
                            quantity = metadata?.batchSize || metadata?.successCount || null;
                        }
                        catch (error) {
                        }
                    }
                    return {
                        id: log.id,
                        user: log.user.username || log.user.email,
                        operation: log.operation,
                        timestamp: log.timestamp,
                        processing_time: log.processing_time,
                        realCost: log.realCost,
                        customerCost: log.customerCost,
                        profit: log.profit,
                        profitMargin: log.profitMargin,
                        status: log.success ? 'success' : 'failed',
                        errorType: log.errorType,
                        errorMessage: log.errorMessage,
                        quantity: quantity,
                    };
                });
                const formattedData = (0, permissions_1.filterReportData)(rawFormattedData, req.user.role);
                const totalPages = Math.ceil(total / pageSizeNum);
                const response = {
                    success: true,
                    data: {
                        data: formattedData,
                        total,
                        page: pageNum,
                        pageSize: pageSizeNum,
                        totalPages,
                        hasNext: pageNum < totalPages,
                        hasPrev: pageNum > 1,
                    },
                    message: 'Relatório carregado com sucesso',
                    timestamp: new Date().toISOString(),
                };
                res.json(response);
                logger_1.default.debug('Usage report retrieved', {
                    userId,
                    total,
                    page: pageNum,
                    pageSize: pageSizeNum,
                    filters: { dateFrom, dateTo, operation },
                    service: 'reports',
                });
            }
            catch (error) {
                logger_1.default.error('Error getting usage report:', error);
                const response = {
                    success: false,
                    message: 'Erro ao carregar relatório de uso',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    timestamp: new Date().toISOString(),
                };
                res.status(500).json(response);
            }
        };
        this.exportUsageReport = async (req, res) => {
            try {
                const { format = 'csv', dateFrom, dateTo, operation } = req.query;
                const userId = req.user?.userId;
                if (!userId) {
                    const response = {
                        success: false,
                        message: 'Usuário não autenticado',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(401).json(response);
                    return;
                }
                const prisma = req.tenantDb;
                const whereClause = { userId };
                if (dateFrom || dateTo) {
                    whereClause.timestamp = {};
                    if (dateFrom) {
                        const startDate = new Date(`${dateFrom}T00:00:00`);
                        whereClause.timestamp.gte = startDate;
                    }
                    if (dateTo) {
                        const endDate = new Date(`${dateTo}T23:59:59.999`);
                        whereClause.timestamp.lte = endDate;
                    }
                }
                if (operation) {
                    whereClause.operation = operation;
                }
                const usageLogs = await prisma.usageLog.findMany({
                    where: whereClause,
                    orderBy: { timestamp: 'desc' },
                    include: {
                        user: {
                            select: {
                                username: true,
                                email: true,
                            },
                        },
                    },
                });
                if (format === 'csv') {
                    const headers = ['Usuario', 'Operacao', 'Data_Hora', 'Tempo_Processamento_ms', 'Custo_BRL', 'Quantidade', 'Status', 'Tipo_Erro', 'Mensagem_Erro'];
                    const csvData = usageLogs.map(log => {
                        let quantity = '';
                        if (log.operation === 'generateImagesBatch' && log.metadata) {
                            try {
                                const metadata = typeof log.metadata === 'string'
                                    ? JSON.parse(log.metadata)
                                    : log.metadata;
                                quantity = metadata?.batchSize || metadata?.successCount || '';
                            }
                            catch (error) {
                            }
                        }
                        return [
                            log.user.username || log.user.email,
                            log.operation,
                            log.timestamp.toISOString(),
                            log.processing_time || '',
                            log.customerCost || '',
                            quantity,
                            log.success ? 'Sucesso' : 'Falhou',
                            log.errorType || '',
                            log.errorMessage || ''
                        ];
                    });
                    const csvContent = [headers, ...csvData]
                        .map(row => row.map(field => `"${field}"`).join(','))
                        .join('\n');
                    const filename = `relatorio_uso_${new Date().toISOString().split('T')[0]}.csv`;
                    res.setHeader('Content-Type', 'text/csv');
                    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
                    res.send(csvContent);
                }
                else if (format === 'excel') {
                    const buffer = await this.generateExcelBuffer(usageLogs, req.user.role);
                    const filename = `relatorio_uso_${new Date().toISOString().split('T')[0]}.xlsx`;
                    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
                    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
                    res.send(buffer);
                }
                else if (format === 'pdf') {
                    const buffer = await this.generatePDFBuffer(usageLogs, req.user.role);
                    const filename = `relatorio_uso_${new Date().toISOString().split('T')[0]}.pdf`;
                    res.setHeader('Content-Type', 'application/pdf');
                    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
                    res.send(buffer);
                }
                else {
                    const response = {
                        success: false,
                        message: 'Formato de exportação não suportado. Use format=csv, excel ou pdf',
                        timestamp: new Date().toISOString(),
                    };
                    res.status(400).json(response);
                }
                logger_1.default.info('Usage report exported', {
                    userId,
                    format,
                    recordCount: usageLogs.length,
                    filters: { dateFrom, dateTo, operation },
                    service: 'reports',
                });
            }
            catch (error) {
                logger_1.default.error('Error exporting usage report:', error);
                const response = {
                    success: false,
                    message: 'Erro ao exportar relatório',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    timestamp: new Date().toISOString(),
                };
                res.status(500).json(response);
            }
        };
    }
    async generateExcelBuffer(usageLogs, userRole) {
        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'Hypnobox Business Performance Studio';
        workbook.created = new Date();
        const worksheet = workbook.addWorksheet('Relatório de Uso');
        const baseColumns = [
            { header: 'Usuário', key: 'user', width: 30 },
            { header: 'Operação', key: 'operation', width: 30 },
            { header: 'Data/Hora', key: 'timestamp', width: 25 },
            { header: 'Quantidade', key: 'quantity', width: 15 },
            { header: 'Status', key: 'status', width: 15 },
        ];
        const financialColumns = (0, permissions_1.canViewFinancialData)(userRole) ? [
            { header: 'Custo Real (R$)', key: 'realCost', width: 20 },
            { header: 'Custo Cliente (R$)', key: 'customerCost', width: 20 },
            { header: 'Lucro (R$)', key: 'profit', width: 15 },
            { header: 'Margem (%)', key: 'profitMargin', width: 15 },
        ] : [];
        worksheet.columns = [...baseColumns, ...financialColumns];
        worksheet.getRow(1).font = { bold: true };
        worksheet.getRow(1).fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFE0E0E0' }
        };
        usageLogs.forEach(log => {
            let quantity = '';
            if (log.operation === 'generateImagesBatch' && log.metadata) {
                try {
                    const metadata = typeof log.metadata === 'string' ? JSON.parse(log.metadata) : log.metadata;
                    quantity = metadata?.batchSize || metadata?.successCount || '';
                }
                catch (error) {
                }
            }
            const rowData = {
                user: log.user?.username || log.user?.email || 'N/A',
                operation: log.operation,
                timestamp: log.timestamp.toLocaleString('pt-BR'),
                quantity,
                status: log.success ? 'Sucesso' : 'Falhou',
            };
            if ((0, permissions_1.canViewFinancialData)(userRole)) {
                rowData.realCost = Number(log.realCost || 0).toFixed(2);
                rowData.customerCost = Number(log.customerCost || 0).toFixed(2);
                rowData.profit = Number(log.profit || 0).toFixed(2);
                rowData.profitMargin = Number(log.profitMargin || 0).toFixed(2);
            }
            worksheet.addRow(rowData);
        });
        worksheet.columns.forEach(column => {
            if (column.header) {
                column.width = Math.max(column.width || 10, String(column.header).length + 2);
            }
        });
        return await workbook.xlsx.writeBuffer();
    }
    async generatePDFBuffer(usageLogs, userRole) {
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
            doc.text(`Total de registros: ${usageLogs.length}`, 40, 110);
            const hasFinancialData = (0, permissions_1.canViewFinancialData)(userRole);
            const margin = 40;
            const pageWidth = doc.page.width - (2 * margin);
            const startY = 140;
            let currentY = startY;
            let headers;
            let columnWidths;
            if (hasFinancialData) {
                headers = ['Usuário', 'Operação', 'Data/Hora', 'Qtd', 'Status', 'Custo Real', 'Custo Cliente', 'Lucro', 'Margem'];
                columnWidths = [85, 90, 90, 30, 40, 60, 60, 50, 50];
            }
            else {
                headers = ['Usuário', 'Operação', 'Data/Hora', 'Quantidade', 'Status'];
                columnWidths = [110, 130, 110, 80, 85];
            }
            const totalTableWidth = columnWidths.reduce((sum, width) => sum + width, 0);
            if (totalTableWidth > pageWidth) {
                const scale = pageWidth / totalTableWidth;
                columnWidths = columnWidths.map(width => width * scale);
            }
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
            usageLogs.forEach((log, index) => {
                if (index % 2 === 1) {
                    doc.rect(margin, currentY, pageWidth, rowHeight).fill('#f8f9fa');
                }
                let quantity = '';
                if (log.operation === 'generateImagesBatch' && log.metadata) {
                    try {
                        const metadata = typeof log.metadata === 'string' ? JSON.parse(log.metadata) : log.metadata;
                        quantity = String(metadata?.batchSize || metadata?.successCount || '');
                    }
                    catch {
                        quantity = '';
                    }
                }
                const user = (log.user?.username || log.user?.email || 'N/A').substring(0, hasFinancialData ? 22 : 30);
                const operation = log.operation.substring(0, hasFinancialData ? 20 : 25);
                const dateTime = log.timestamp.toLocaleString('pt-BR');
                const status = log.success ? (hasFinancialData ? 'OK' : 'Sucesso') : (hasFinancialData ? 'Erro' : 'Falhou');
                let rowData;
                if (hasFinancialData) {
                    rowData = [
                        user,
                        operation,
                        dateTime,
                        quantity || '1',
                        status,
                        `R$ ${Number(log.realCost || 0).toFixed(2)}`,
                        `R$ ${Number(log.customerCost || 0).toFixed(2)}`,
                        `R$ ${Number(log.profit || 0).toFixed(2)}`,
                        `${Number(log.profitMargin || 0).toFixed(1)}%`
                    ];
                }
                else {
                    rowData = [
                        user,
                        operation,
                        dateTime,
                        quantity || '1',
                        status
                    ];
                }
                x = margin;
                rowData.forEach((cellData, colIndex) => {
                    const align = colIndex >= (hasFinancialData ? 3 : 3) ? 'center' : 'left';
                    doc.text(cellData, x + 2, currentY + 7, {
                        width: columnWidths[colIndex] - 4,
                        align: align,
                        height: rowHeight - 2,
                        ellipsis: false
                    });
                    x += columnWidths[colIndex];
                });
                currentY += rowHeight;
            });
            if (hasFinancialData && usageLogs.length > 0) {
                currentY += 15;
                const totals = usageLogs.reduce((acc, log) => ({
                    realCost: acc.realCost + (Number(log.realCost) || 0),
                    customerCost: acc.customerCost + (Number(log.customerCost) || 0),
                    profit: acc.profit + (Number(log.profit) || 0)
                }), { realCost: 0, customerCost: 0, profit: 0 });
                const avgMargin = totals.customerCost > 0 ? (totals.profit / totals.customerCost) * 100 : 0;
                doc.rect(margin, currentY, pageWidth, 50).fill('#f0f9ff').stroke('#1e40af');
                doc.fontSize(11).fillColor('#1e40af').font('Helvetica-Bold');
                doc.text('Resumo Financeiro', margin + 10, currentY + 8);
                doc.fontSize(9).fillColor('#000000').font('Helvetica');
                const col1X = margin + 10;
                const col2X = margin + (pageWidth / 2);
                doc.text(`Custo Real Total: R$ ${totals.realCost.toFixed(2)}`, col1X, currentY + 25);
                doc.text(`Receita Total: R$ ${totals.customerCost.toFixed(2)}`, col2X, currentY + 25);
                doc.text(`Lucro Total: R$ ${totals.profit.toFixed(2)}`, col1X, currentY + 38);
                doc.text(`Margem Média: ${avgMargin.toFixed(1)}%`, col2X, currentY + 38);
            }
            doc.fontSize(8).fillColor('#666666');
            doc.text('© 2025 Hypnobox Business Performance Studio', margin, doc.page.height - 25, {
                align: 'center',
                width: pageWidth
            });
            doc.end();
        });
    }
}
exports.ReportsController = ReportsController;
//# sourceMappingURL=ReportsController.js.map