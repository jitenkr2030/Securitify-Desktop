import ExcelJS from 'exceljs';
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
 * Excel Generator for Reports
 * Uses ExcelJS for professional spreadsheet generation
 */
export async function generateReportExcel(
  template: ReportData,
  data: any[],
  outputDir: string,
  filename: string
): Promise<GenerationResult> {
  try {
    // Ensure output directory exists
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    
    const filePath = path.join(outputDir, `${filename}.xlsx`);
    const workbook = new ExcelJS.Workbook();
    
    // Set workbook properties
    workbook.creator = 'Securitify LocalHub';
    workbook.created = new Date();
    workbook.modified = new Date();
    workbook.title = template.name;
    workbook.subject = template.description || template.type;
    
    // Create main report sheet
    const worksheet = workbook.addWorksheet('Report', {
      views: [{ state: 'frozen', xSplit: 0, ySplit: 1 }]
    });
    
    // Get configuration
    const config = JSON.parse(template.config || '{}');
    const columns = config.columns || getDefaultColumns(template.type);
    
    // Define columns with styling
    worksheet.columns = columns.map((col: string) => ({
      header: col.toUpperCase(),
      key: col.toLowerCase().replace(/\s+/g, ''),
      width: getColumnWidth(col)
    }));
    
    // Apply header styles
    const headerRow = worksheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: '3B82F6' }
    };
    headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
    headerRow.height = 25;
    
    // Add data rows
    const displayData = Array.isArray(data) ? data.slice(0, 100000) : [data];
    
    displayData.forEach((item: any, index: number) => {
      const rowData: Record<string, any> = {};
      
      columns.forEach((col: string) => {
        const key = col.toLowerCase().replace(/\s+/g, '');
        rowData[key] = formatValue(item[key] || item[col] || '-', col);
      });
      
      const row = worksheet.addRow(rowData);
      
      // Apply row styles
      if (index % 2 === 1) {
        row.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'F8FAFC' }
        };
      }
      
      row.alignment = { vertical: 'middle' };
    });
    
    // Apply data styles
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber > 1) {
        row.eachCell((cell) => {
          cell.border = {
            top: { style: 'thin', color: { argb: 'E2E8F0' } },
            bottom: { style: 'thin', color: { argb: 'E2E8F0' } },
            left: { style: 'thin', color: { argb: 'E2E8F0' } },
            right: { style: 'thin', color: { argb: 'E2E8F0' } }
          };
        });
      }
    });
    
    // Add summary sheet if data is large
    if (displayData.length > 1000) {
      addSummarySheet(workbook, template, displayData.length);
    }
    
    // Add metadata sheet
    addMetadataSheet(workbook, template, displayData.length);
    
    // Save workbook
    await workbook.xlsx.writeFile(filePath);
    
    const stats = fs.statSync(filePath);
    logger.info('Excel report generated', { filePath, size: stats.size });
    
    return { filePath, fileSize: stats.size };
    
  } catch (error) {
    logger.error('Excel generation error', { error });
    throw error;
  }
}

/**
 * Add summary statistics sheet
 */
function addSummarySheet(workbook: ExcelJS.Workbook, template: ReportData, recordCount: number) {
  const worksheet = workbook.addWorksheet('Summary', {
    views: [{ state: 'frozen', xSplit: 0, ySplit: 1 }]
  });
  
  // Title
  worksheet.mergeCells('A1:B1');
  worksheet.getCell('A1').value = 'Report Summary';
  worksheet.getCell('A1').font = { bold: true, size: 16 };
  worksheet.getCell('A1').alignment = { horizontal: 'center' };
  
  // Summary data
  const summaryData = [
    { label: 'Report Name', value: template.name },
    { label: 'Report Type', value: template.type },
    { label: 'Generated At', value: new Date().toLocaleString() },
    { label: 'Total Records', value: recordCount }
  ];
  
  worksheet.columns = [
    { key: 'label', width: 20 },
    { key: 'value', width: 40 }
  ];
  
  summaryData.forEach((item, index) => {
    const row = worksheet.addRow(item);
    
    if (index === 0) {
      row.font = { bold: true };
    }
  });
}

/**
 * Add metadata sheet with column descriptions
 */
function addMetadataSheet(workbook: ExcelJS.Workbook, template: ReportData, recordCount: number) {
  const worksheet = workbook.addWorksheet('Metadata');
  
  // Title
  worksheet.mergeCells('A1:C1');
  worksheet.getCell('A1').value = 'Column Metadata';
  worksheet.getCell('A1').font = { bold: true, size: 14 };
  
  // Column definitions
  const config = JSON.parse(template.config || '{}');
  const columns = config.columns || getDefaultColumns(template.type);
  const descriptions = config.columnDescriptions || {};
  
  worksheet.columns = [
    { header: 'Column', key: 'column', width: 25 },
    { header: 'Type', key: 'type', width: 15 },
    { header: 'Description', key: 'description', width: 40 }
  ];
  
  // Style header
  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: '64748B' }
  };
  
  // Add column info
  columns.forEach((col: string) => {
    worksheet.addRow({
      column: col,
      type: 'String',
      description: descriptions[col] || 'No description'
    });
  });
  
  // Generation info
  worksheet.addRow({});
  worksheet.addRow({ column: 'Generated By', type: '', description: 'Securitify LocalHub' });
  worksheet.addRow({ column: 'Generation Date', type: '', description: new Date().toISOString() });
  worksheet.addRow({ column: 'Total Records', type: '', description: recordCount.toString() });
}

/**
 * Get default columns based on report type
 */
function getDefaultColumns(type: string): string[] {
  const columnMap: Record<string, string[]> = {
    incident_summary: ['Title', 'Type', 'Severity', 'Status', 'Guard', 'Date', 'Location'],
    attendance_report: ['Guard', 'Date', 'Check In', 'Check Out', 'Status', 'Post', 'Verification'],
    guard_performance: ['Guard', 'Total Shifts', 'On Time Arrivals', 'Attendance Rate', 'Avg Hours'],
    alert_summary: ['Type', 'Message', 'Severity', 'Status', 'Guard', 'Date', 'Location'],
    payroll_report: ['Guard', 'Employee ID', 'Month', 'Base Salary', 'Overtime', 'Deductions', 'Net Salary'],
    psara_compliance: ['Report Type', 'Period', 'Status', 'Submission Date', 'Approval Date', 'Generated By']
  };
  
  return columnMap[type] || ['ID', 'Name', 'Status', 'Created At', 'Updated At'];
}

/**
 * Get column width based on content type
 */
function getColumnWidth(column: string): number {
  const widthMap: Record<string, number> = {
    'Title': 30,
    'Description': 40,
    'Location': 25,
    'Message': 35,
    'Guard': 20,
    'Employee ID': 15,
    'Email': 30,
    'Phone': 15,
    'Date': 12,
    'Time': 10,
    'Amount': 15,
    'Salary': 15,
    'Status': 12,
    'Type': 15,
    'Severity': 12
  };
  
  return widthMap[column] || 15;
}

/**
 * Format cell value based on column type
 */
function formatValue(value: any, column: string): string {
  if (value === null || value === undefined) return '';
  
  // Date formatting
  if (value instanceof Date || (typeof value === 'string' && value.match(/^\d{4}-\d{2}-\d{2}/))) {
    const date = new Date(value);
    return date.toLocaleDateString('en-IN');
  }
  
  // DateTime formatting
  if (typeof value === 'string' && value.match(/^\d{4}-\d{2}-\d{2}T/)) {
    const date = new Date(value);
    return date.toLocaleString('en-IN');
  }
  
  // Currency formatting
  if (column.toLowerCase().includes('salary') || 
      column.toLowerCase().includes('amount') || 
      column.toLowerCase().includes('wages') ||
      column.toLowerCase().includes('deduction') ||
      column.toLowerCase().includes('overtime')) {
    if (typeof value === 'number') {
      return value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
  }
  
  // Percentage formatting
  if (column.toLowerCase().includes('rate') || column.toLowerCase().includes('percentage')) {
    if (typeof value === 'number') {
      return `${(value * 100).toFixed(1)}%`;
    }
  }
  
  // Boolean formatting
  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }
  
  // Number formatting
  if (typeof value === 'number' && !column.toLowerCase().includes('id')) {
    return value.toLocaleString('en-IN');
  }
  
  return String(value);
}

export default { generateReportExcel };
