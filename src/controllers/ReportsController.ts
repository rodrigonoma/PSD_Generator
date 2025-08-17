import { Request, Response } from 'express';
import logger from '../utils/logger';
import { ApiResponse } from '../models';
import { filterReportData, filterMetrics, canViewFinancialData } from '../middleware/permissions';
import * as ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';

export class ReportsController {
  /**
   * Generate Excel file from usage data
   */
  private async generateExcelBuffer(usageLogs: any[], userRole: string): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Hypnobox Business Performance Studio';
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet('Relatório de Uso');

    // Define columns based on user role
    const baseColumns = [
      { header: 'Usuário', key: 'user', width: 30 },
      { header: 'Operação', key: 'operation', width: 30 },
      { header: 'Data/Hora', key: 'timestamp', width: 25 },
      { header: 'Quantidade', key: 'quantity', width: 15 },
      { header: 'Status', key: 'status', width: 15 },
    ];

    const financialColumns = canViewFinancialData(userRole) ? [
      { header: 'Custo Real (R$)', key: 'realCost', width: 20 },
      { header: 'Custo Cliente (R$)', key: 'customerCost', width: 20 },
      { header: 'Lucro (R$)', key: 'profit', width: 15 },
      { header: 'Margem (%)', key: 'profitMargin', width: 15 },
    ] : [];

    worksheet.columns = [...baseColumns, ...financialColumns];

    // Style header row
    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E0E0' }
    };

    // Add data rows
    usageLogs.forEach(log => {
      let quantity = '';
      if (log.operation === 'generateImagesBatch' && log.metadata) {
        try {
          const metadata = typeof log.metadata === 'string' ? JSON.parse(log.metadata) : log.metadata;
          quantity = metadata?.batchSize || metadata?.successCount || '';
        } catch (error) {
          // If metadata parsing fails, quantity remains empty
        }
      }

      const rowData: any = {
        user: log.user?.username || log.user?.email || 'N/A',
        operation: log.operation,
        timestamp: log.timestamp.toLocaleString('pt-BR'),
        quantity,
        status: log.success ? 'Sucesso' : 'Falhou',
      };

      if (canViewFinancialData(userRole)) {
        rowData.realCost = Number(log.realCost || 0).toFixed(2);
        rowData.customerCost = Number(log.customerCost || 0).toFixed(2);
        rowData.profit = Number(log.profit || 0).toFixed(2);
        rowData.profitMargin = Number(log.profitMargin || 0).toFixed(2);
      }

      worksheet.addRow(rowData);
    });

    // Auto-fit columns
    worksheet.columns.forEach(column => {
      if (column.header) {
        column.width = Math.max(column.width || 10, String(column.header).length + 2);
      }
    });

    return await workbook.xlsx.writeBuffer() as Buffer;
  }

  /**
   * Generate PDF file from usage data
   */
  private async generatePDFBuffer(usageLogs: any[], userRole: string): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      try {
        const buffers: Buffer[] = [];
        const doc = new PDFDocument({ 
          margin: 50,
          size: 'A4'
        });

        doc.on('data', (chunk) => buffers.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(buffers)));
        doc.on('error', reject);

        const hasFinancialData = canViewFinancialData(userRole);

        // Simple header that works
        doc.fontSize(16).text('HYPNOBOX Business Performance Studio', 50, 50);
        doc.fontSize(12).text('Relatório de Uso do Sistema', 50, 80);
        doc.fontSize(10).text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 50, 110);
        doc.text(`Total de registros: ${usageLogs.length}`, 50, 130);

        let y = 160;

        if (usageLogs.length === 0) {
          doc.text('Nenhum registro encontrado para o período selecionado.', 50, y);
        } else {
          // Headers based on permissions
          doc.fontSize(9).font('Helvetica-Bold');
          if (hasFinancialData) {
            doc.text('USUÁRIO', 50, y);
            doc.text('OPERAÇÃO', 130, y);
            doc.text('DATA/HORA', 230, y);
            doc.text('QTD', 320, y);
            doc.text('STATUS', 350, y);
            doc.text('CUSTO REAL', 400, y);
            doc.text('CUSTO CLIENTE', 470, y);
          } else {
            doc.text('USUÁRIO', 50, y);
            doc.text('OPERAÇÃO', 150, y);
            doc.text('DATA/HORA', 300, y);
            doc.text('QUANTIDADE', 400, y);
            doc.text('STATUS', 480, y);
          }
          
          y += 20;
          
          // Simple separator line
          doc.moveTo(50, y).lineTo(550, y).stroke();
          y += 10;

          // Data rows
          doc.font('Helvetica').fontSize(8);
          
          usageLogs.forEach((log, index) => {
            if (y > 750) {
              doc.addPage();
              y = 50;
            }

            // Prepare data
            let quantity = '1';
            if (log.operation === 'generateImagesBatch' && log.metadata) {
              try {
                const metadata = typeof log.metadata === 'string' ? JSON.parse(log.metadata) : log.metadata;
                quantity = String(metadata?.batchSize || metadata?.successCount || '1');
              } catch { 
                quantity = '1'; 
              }
            }

            const user = (log.user?.username || log.user?.email || 'N/A').substring(0, 15);
            const operation = log.operation.substring(0, 18);
            const dateTime = new Date(log.timestamp).toLocaleDateString('pt-BR');
            const status = log.success ? 'Sucesso' : 'Falhou';

            if (hasFinancialData) {
              doc.text(user, 50, y);
              doc.text(operation, 130, y);
              doc.text(dateTime, 230, y);
              doc.text(quantity, 320, y);
              doc.text(status, 350, y);
              doc.text(`R$ ${Number(log.realCost || 0).toFixed(2)}`, 400, y);
              doc.text(`R$ ${Number(log.customerCost || 0).toFixed(2)}`, 470, y);
            } else {
              doc.text(user, 50, y);
              doc.text(operation, 150, y);
              doc.text(dateTime, 300, y);
              doc.text(quantity, 400, y);
              doc.text(status, 480, y);
            }
            
            y += 15;
          });

          // Financial summary if applicable
          if (hasFinancialData && usageLogs.length > 0) {
            y += 20;
            
            const totals = usageLogs.reduce((acc, log) => ({
              realCost: acc.realCost + (Number(log.realCost) || 0),
              customerCost: acc.customerCost + (Number(log.customerCost) || 0),
              profit: acc.profit + (Number(log.profit) || 0)
            }), { realCost: 0, customerCost: 0, profit: 0 });

            doc.fontSize(10).font('Helvetica-Bold');
            doc.text('RESUMO FINANCEIRO:', 50, y);
            y += 15;
            
            doc.fontSize(9).font('Helvetica');
            doc.text(`Custo Real Total: R$ ${totals.realCost.toFixed(2)}`, 50, y);
            y += 12;
            doc.text(`Receita Total: R$ ${totals.customerCost.toFixed(2)}`, 50, y);
            y += 12;
            doc.text(`Lucro Total: R$ ${totals.profit.toFixed(2)}`, 50, y);
          }
        }

        // Footer
        doc.fontSize(8).text('© 2025 Hypnobox Business Performance Studio', 50, 750);

        doc.end();
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Get usage metrics for dashboard
   */
  getUsageMetrics = async (req: Request, res: Response): Promise<void> => {
    try {
      const { dateFrom, dateTo, operation } = req.query;
      const userId = req.user?.userId;

      if (!userId) {
        const response: ApiResponse = {
          success: false,
          message: 'Usuário não autenticado',
          timestamp: new Date().toISOString(),
        };
        res.status(401).json(response);
        return;
      }

      const prisma = req.tenantDb;

      // Build where clause
      const whereClause: any = { userId };

      if (dateFrom || dateTo) {
        whereClause.timestamp = {};
        if (dateFrom) {
          // Start of day in local timezone - force interpretation as local date
          const startDate = new Date(`${dateFrom}T00:00:00`);
          whereClause.timestamp.gte = startDate;
        }
        if (dateTo) {
          // End of day in local timezone - force interpretation as local date
          const endDate = new Date(`${dateTo}T23:59:59.999`);
          whereClause.timestamp.lte = endDate;
        }
      }

      if (operation) {
        whereClause.operation = operation as string;
      }

      // Get usage logs and image generations in parallel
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

      // Calculate metrics
      const totalOperations = usageLogs.length;
      const successfulOperations = usageLogs.filter(log => log.success).length;
      const successRate = totalOperations > 0 ? (successfulOperations / totalOperations) * 100 : 0;
      
      // Cost and profit metrics
      const totalRealCost = usageLogs.reduce((sum, log) => sum + (Number(log.realCost) || 0), 0);
      const totalCustomerCost = usageLogs.reduce((sum, log) => sum + (Number(log.customerCost) || 0), 0);
      const totalProfit = usageLogs.reduce((sum, log) => sum + (Number(log.profit) || 0), 0);
      const avgProfitMargin = usageLogs.length > 0 
        ? usageLogs.reduce((sum, log) => sum + (Number(log.profitMargin) || 0), 0) / usageLogs.length
        : 0;
      
      const totalImages = imageGenerations.reduce((sum, gen) => sum + gen.generatedImages.length, 0);
      const successfulImages = imageGenerations.reduce(
        (sum, gen) => sum + gen.generatedImages.filter(img => img.success).length, 
        0
      );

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
        avgProcessingTime: avgProcessingTime / 1000, // Convert to seconds
      };

      // Filter metrics based on user role
      const metrics = filterMetrics(allMetrics, req.user!.role);

      const response: ApiResponse = {
        success: true,
        data: metrics,
        message: 'Métricas carregadas com sucesso',
        timestamp: new Date().toISOString(),
      };

      res.json(response);

      logger.debug('Usage metrics retrieved', {
        userId,
        metrics,
        filters: { dateFrom, dateTo, operation },
        service: 'reports',
      });
    } catch (error) {
      logger.error('Error getting usage metrics:', error);
      
      const response: ApiResponse = {
        success: false,
        message: 'Erro ao carregar métricas de uso',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  };

  /**
   * Get usage report with pagination and filters
   */
  getUsageReport = async (req: Request, res: Response): Promise<void> => {
    try {
      const { 
        page = '1', 
        pageSize = '15', 
        dateFrom, 
        dateTo, 
        operation 
      } = req.query;
      
      const userId = req.user?.userId;
      const pageNum = parseInt(page as string, 10);
      const pageSizeNum = parseInt(pageSize as string, 10);
      const skip = (pageNum - 1) * pageSizeNum;

      if (!userId) {
        const response: ApiResponse = {
          success: false,
          message: 'Usuário não autenticado',
          timestamp: new Date().toISOString(),
        };
        res.status(401).json(response);
        return;
      }

      const prisma = req.tenantDb;

      // Build where clause
      const whereClause: any = { userId };

      if (dateFrom || dateTo) {
        whereClause.timestamp = {};
        if (dateFrom) {
          // Start of day in local timezone - force interpretation as local date
          const startDate = new Date(`${dateFrom}T00:00:00`);
          whereClause.timestamp.gte = startDate;
        }
        if (dateTo) {
          // End of day in local timezone - force interpretation as local date
          const endDate = new Date(`${dateTo}T23:59:59.999`);
          whereClause.timestamp.lte = endDate;
        }
      }

      if (operation) {
        whereClause.operation = operation as string;
      }

      // Get total count and paginated data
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

      // Format data for frontend
      const rawFormattedData = usageLogs.map(log => {
        let quantity = null;
        
        // Extract quantity from metadata for batch operations
        if (log.operation === 'generateImagesBatch' && log.metadata) {
          try {
            const metadata = typeof log.metadata === 'string' 
              ? JSON.parse(log.metadata) 
              : log.metadata;
            quantity = metadata?.batchSize || metadata?.successCount || null;
          } catch (error) {
            // If metadata parsing fails, quantity remains null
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

      // Filter data based on user role
      const formattedData = filterReportData(rawFormattedData, req.user!.role);

      const totalPages = Math.ceil(total / pageSizeNum);

      const response: ApiResponse = {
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

      logger.debug('Usage report retrieved', {
        userId,
        total,
        page: pageNum,
        pageSize: pageSizeNum,
        filters: { dateFrom, dateTo, operation },
        service: 'reports',
      });
    } catch (error) {
      logger.error('Error getting usage report:', error);
      
      const response: ApiResponse = {
        success: false,
        message: 'Erro ao carregar relatório de uso',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  };

  /**
   * Export usage report
   */
  exportUsageReport = async (req: Request, res: Response): Promise<void> => {
    try {
      const { format = 'csv', dateFrom, dateTo, operation } = req.query;
      const userId = req.user?.userId;

      if (!userId) {
        const response: ApiResponse = {
          success: false,
          message: 'Usuário não autenticado',
          timestamp: new Date().toISOString(),
        };
        res.status(401).json(response);
        return;
      }

      const prisma = req.tenantDb;

      // Build where clause
      const whereClause: any = { userId };

      if (dateFrom || dateTo) {
        whereClause.timestamp = {};
        if (dateFrom) {
          // Start of day in local timezone - force interpretation as local date
          const startDate = new Date(`${dateFrom}T00:00:00`);
          whereClause.timestamp.gte = startDate;
        }
        if (dateTo) {
          // End of day in local timezone - force interpretation as local date
          const endDate = new Date(`${dateTo}T23:59:59.999`);
          whereClause.timestamp.lte = endDate;
        }
      }

      if (operation) {
        whereClause.operation = operation as string;
      }

      // Get all data for export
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
        // Generate CSV
        const headers = ['Usuario', 'Operacao', 'Data_Hora', 'Tempo_Processamento_ms', 'Custo_BRL', 'Quantidade', 'Status', 'Tipo_Erro', 'Mensagem_Erro'];
        const csvData = usageLogs.map(log => {
          let quantity = '';
          
          // Extract quantity from metadata for batch operations
          if (log.operation === 'generateImagesBatch' && log.metadata) {
            try {
              const metadata = typeof log.metadata === 'string' 
                ? JSON.parse(log.metadata) 
                : log.metadata;
              quantity = metadata?.batchSize || metadata?.successCount || '';
            } catch (error) {
              // If metadata parsing fails, quantity remains empty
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
      } else if (format === 'excel') {
        // Generate Excel
        const buffer = await this.generateExcelBuffer(usageLogs, req.user!.role);
        const filename = `relatorio_uso_${new Date().toISOString().split('T')[0]}.xlsx`;
        
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.send(buffer);
      } else if (format === 'pdf') {
        // Generate PDF
        logger.info('Generating PDF report', { recordCount: usageLogs.length, userId });
        
        if (usageLogs.length === 0) {
          logger.warn('No data found for PDF generation');
        }
        
        const buffer = await this.generatePDFBuffer(usageLogs, req.user!.role);
        const filename = `relatorio_uso_${new Date().toISOString().split('T')[0]}.pdf`;
        
        logger.info('PDF buffer generated', { bufferSize: buffer.length });
        
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.send(buffer);
      } else {
        // Unsupported format
        const response: ApiResponse = {
          success: false,
          message: 'Formato de exportação não suportado. Use format=csv, excel ou pdf',
          timestamp: new Date().toISOString(),
        };
        res.status(400).json(response);
      }

      logger.info('Usage report exported', {
        userId,
        format,
        recordCount: usageLogs.length,
        filters: { dateFrom, dateTo, operation },
        service: 'reports',
      });
    } catch (error) {
      logger.error('Error exporting usage report:', error);
      
      const response: ApiResponse = {
        success: false,
        message: 'Erro ao exportar relatório',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      };

      res.status(500).json(response);
    }
  };
}