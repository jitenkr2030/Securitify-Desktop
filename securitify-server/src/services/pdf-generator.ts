import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger.js';

interface ReportData {
  name: string;
  description?: string;
  type: string;
  category: string;
  config: string;
  format: string;
}

interface GenerationResult {
  filePath: string;
  fileSize: number;
}

/**
 * PDF Generator for Reports
 * Uses PDFKit for professional report generation
 */
export async function generateReportPDF(
  template: ReportData,
  data: any[],
  outputDir: string,
  filename: string
): Promise<GenerationResult> {
  return new Promise((resolve, reject) => {
    try {
      // Ensure output directory exists
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }
      
      const filePath = path.join(outputDir, `${filename}.pdf`);
      const doc = new PDFDocument({
        size: 'A4',
        margins: { top: 50, bottom: 50, left: 50, right: 50 },
        info: {
          Title: template.name,
          Author: 'Securitify LocalHub',
          Subject: template.description || template.type,
          CreationDate: new Date()
        }
      });
      
      const writeStream = fs.createWriteStream(filePath);
      doc.pipe(writeStream);
      
      // Header
      generateHeader(doc, template);
      
      // Report metadata
      generateMetadata(doc, data.length);
      
      // Content based on report type
      generateContent(doc, template, data);
      
      // Footer
      generateFooter(doc);
      
      // Finalize
      doc.end();
      
      writeStream.on('finish', () => {
        const stats = fs.statSync(filePath);
        logger.info('PDF report generated', { filePath, size: stats.size });
        resolve({ filePath, fileSize: stats.size });
      });
      
      writeStream.on('error', (error) => {
        logger.error('PDF write stream error', { error });
        reject(error);
      });
      
    } catch (error) {
      logger.error('PDF generation error', { error });
      reject(error);
    }
  });
}

/**
 * Generate report header
 */
function generateHeader(doc: typeof PDFDocument.prototype, template: ReportData) {
  // Logo placeholder
  doc.rect(50, 50, 50, 50)
     .fill('#3B82F6');
  
  doc.fillColor('#1E40AF')
     .fontSize(24)
     .text('Securitify', 110, 55, { continued: true })
     .fillColor('#64748B')
     .fontSize(14)
     .text(' LocalHub');
  
  // Report title
  doc.fillColor('#1E293B')
     .fontSize(20)
     .text(template.name, 50, 120);
  
  // Description
  if (template.description) {
    doc.fillColor('#64748B')
       .fontSize(10)
       .text(template.description, 50, 145, { align: 'left' });
  }
  
  // Separator line
  doc.strokeColor('#E2E8F0')
     .lineWidth(1)
     .moveTo(50, 175)
     .lineTo(545, 175)
     .stroke();
  
  doc.moveDown(2);
}

/**
 * Generate metadata section
 */
function generateMetadata(doc: typeof PDFDocument.prototype, recordCount: number) {
  const now = new Date();
  
  doc.fontSize(10)
     .fillColor('#64748B');
  
  doc.text(`Report Date: ${now.toLocaleDateString()}`, 50, 190)
     .text(`Generated At: ${now.toLocaleTimeString()}`, 50, 205)
     .text(`Total Records: ${recordCount}`, 50, 220);
  
  doc.moveDown(2);
}

/**
 * Generate report content based on type
 */
function generateContent(doc: typeof PDFDocument.prototype, template: ReportData, data: any[]) {
  const config = JSON.parse(template.config || '{}');
  const columns = config.columns || getDefaultColumns(template.type);
  
  // Table header
  const tableTop = doc.y;
  const cellPadding = 5;
  const columnWidth = (545 - 100) / columns.length;
  
  // Header background
  doc.rect(50, tableTop, 495, 25)
     .fill('#F1F5F9');
  
  doc.fillColor('#1E293B')
     .fontSize(10)
     .font('Helvetica-Bold');
  
  columns.forEach((col: string, index: number) => {
    doc.text(col, 55 + (index * columnWidth), tableTop + cellPadding, {
      width: columnWidth - 10,
      align: 'left'
    });
  });
  
  // Table rows
  doc.font('Helvetica').fontSize(9);
  let rowTop = tableTop + 25;
  
  // Limit to 50 records for PDF
  const displayData = Array.isArray(data) ? data.slice(0, 50) : [data];
  
  displayData.forEach((item: any, rowIndex: number) => {
    // Alternating row colors
    if (rowIndex % 2 === 1) {
      doc.rect(50, rowTop, 495, 20)
         .fill('#FAFAFA');
    }
    
    doc.fillColor('#334155');
    
    columns.forEach((col: string, colIndex: number) => {
      const key = col.toLowerCase().replace(/\s+/g, '');
      const value = item[key] || item[col] || '-';
      const formattedValue = formatValue(value, col);
      
      doc.text(String(formattedValue).substring(0, 30), 55 + (colIndex * columnWidth), rowTop + 6, {
        width: columnWidth - 10,
        align: 'left'
      });
    });
    
    rowTop += 20;
    
    // New page if needed
    if (rowTop > 750 && rowIndex < displayData.length - 1) {
      doc.addPage();
      rowTop = 50;
    }
  });
  
  doc.y = rowTop + 20;
}

/**
 * Generate report footer
 */
function generateFooter(doc: typeof PDFDocument.prototype) {
  const pageCount = doc.bufferedPageRange().count;
  
  for (let i = 0; i < pageCount; i++) {
    doc.switchToPage(i);
    
    // Footer line
    doc.strokeColor('#E2E8F0')
       .lineWidth(0.5)
       .moveTo(50, 780)
       .lineTo(545, 780)
       .stroke();
    
    // Footer text
    doc.fillColor('#94A3B8')
       .fontSize(8)
       .text(
         `Page ${i + 1} of ${pageCount} | Generated by Securitify LocalHub | ${new Date().toISOString()}`,
         50,
         790,
         { align: 'center' }
       );
  }
}

/**
 * Get default columns based on report type
 */
function getDefaultColumns(type: string): string[] {
  const columnMap: Record<string, string[]> = {
    incident_summary: ['Title', 'Type', 'Severity', 'Status', 'Guard', 'Date'],
    attendance_report: ['Guard', 'Date', 'Check In', 'Check Out', 'Status', 'Post'],
    guard_performance: ['Guard ID', 'Total Shifts', 'Avg Check In', 'Attendance Rate'],
    alert_summary: ['Type', 'Message', 'Severity', 'Status', 'Guard', 'Date'],
    payroll_report: ['Guard', 'Month', 'Base Salary', 'Overtime', 'Deductions', 'Net Salary'],
    psara_compliance: ['Report Type', 'Period', 'Status', 'Submission Date', 'Generated By']
  };
  
  return columnMap[type] || ['ID', 'Name', 'Status', 'Created At'];
}

/**
 * Format cell value based on column type
 */
function formatValue(value: any, column: string): string {
  if (value === null || value === undefined) return '-';
  
  // Date formatting
  if (value instanceof Date || (typeof value === 'string' && value.match(/^\d{4}-\d{2}-\d{2}/))) {
    const date = new Date(value);
    return date.toLocaleDateString('en-IN');
  }
  
  // Currency formatting
  if (column.toLowerCase().includes('salary') || column.toLowerCase().includes('amount') || column.toLowerCase().includes('wages')) {
    if (typeof value === 'number') {
      return `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
    }
  }
  
  // Boolean formatting
  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }
  
  return String(value);
}

export default { generateReportPDF };
