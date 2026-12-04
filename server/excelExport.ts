import ExcelJS from 'exceljs';
import type { EnquiryRecord } from '../src/types/cms';

export async function generateEnquiriesExcelBuffer(enquiries: EnquiryRecord[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = '360 Management CMS';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Corporate Enquiries');
  sheet.columns = [
    { header: 'Reference ID', key: 'referenceId', width: 22 },
    { header: 'Submitted At', key: 'submittedAtIso', width: 24 },
    { header: 'Full Name', key: 'fullName', width: 24 },
    { header: 'Company', key: 'companyName', width: 26 },
    { header: 'Corporate Email', key: 'corporateEmail', width: 28 },
    { header: 'Phone Number', key: 'phoneNumber', width: 18 },
    { header: 'Interested Service', key: 'interestedService', width: 24 },
    { header: 'Status', key: 'status', width: 14 },
    { header: 'Message', key: 'message', width: 48 },
    { header: 'Admin Notes', key: 'notes', width: 32 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE51B32' },
  };
  headerRow.alignment = { vertical: 'middle' };

  for (const item of enquiries) {
    sheet.addRow({
      referenceId: item.referenceId,
      submittedAtIso: item.submittedAtIso,
      fullName: item.fullName,
      companyName: item.companyName,
      corporateEmail: item.corporateEmail,
      phoneNumber: item.phoneNumber || '',
      interestedService: item.interestedService,
      status: item.status,
      message: item.message,
      notes: item.notes || '',
    });
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
