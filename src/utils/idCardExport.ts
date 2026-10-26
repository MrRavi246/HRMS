import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

interface ExportOptions {
  employeeCode: string;
  employeeName: string;
}

/**
 * Capture an HTML element into a high-resolution canvas (3x scale = ~300 DPI for crisp print).
 */
export async function captureCardCanvas(element: HTMLElement): Promise<HTMLCanvasElement> {
  // Ensure images within element are loaded
  const images = Array.from(element.querySelectorAll('img'));
  await Promise.all(
    images.map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise<void>((resolve) => {
        img.onload = () => resolve();
        img.onerror = () => resolve();
      });
    })
  );

  // Wait for document fonts to be ready
  if (document.fonts) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness errors
    }
  }

  return html2canvas(element, {
    scale: 3,
    useCORS: true,
    allowTaint: true,
    backgroundColor: '#ffffff',
    logging: false,
    imageTimeout: 15000,
    width: 348,
    height: 491,
    windowWidth: 348,
    windowHeight: 491,
    scrollX: 0,
    scrollY: 0,
  } as any);
}

/**
 * Download a single 2-page PDF containing BOTH Front (Page 1) and Back (Page 2) at exact 92x130mm card size.
 * This is the standard format for PVC ID card printers.
 */
export async function downloadTwoSidedCardPdf(
  frontElement: HTMLElement,
  backElement: HTMLElement,
  options: ExportOptions
): Promise<string> {
  const [frontCanvas, backCanvas] = await Promise.all([
    captureCardCanvas(frontElement),
    captureCardCanvas(backElement),
  ]);

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [92, 130],
  });

  // Page 1: Front ID Card (92mm x 130mm)
  const frontImg = frontCanvas.toDataURL('image/png', 1.0);
  pdf.addImage(frontImg, 'PNG', 0, 0, 92, 130, undefined, 'FAST');

  // Page 2: Back ID Card (92mm x 130mm)
  pdf.addPage([92, 130], 'portrait');
  const backImg = backCanvas.toDataURL('image/png', 1.0);
  pdf.addImage(backImg, 'PNG', 0, 0, 92, 130, undefined, 'FAST');

  const filename = `CMK_ID_Card_${options.employeeCode || 'Employee'}_2Sided.pdf`;
  pdf.save(filename);
  return filename;
}

/**
 * Download a single-page A4 PDF sheet containing both Front and Back side-by-side with cutting guides.
 * Ideal for printing on standard office laser/inkjet printers.
 */
export async function downloadA4SheetPdf(
  frontElement: HTMLElement,
  backElement: HTMLElement,
  options: ExportOptions
): Promise<string> {
  const [frontCanvas, backCanvas] = await Promise.all([
    captureCardCanvas(frontElement),
    captureCardCanvas(backElement),
  ]);

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4', // 210 x 297 mm
  });

  const frontImg = frontCanvas.toDataURL('image/png', 1.0);
  const backImg = backCanvas.toDataURL('image/png', 1.0);

  // Header Title
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.setTextColor(0, 72, 130); // #004882
  pdf.text('CMK ELECTRO POWER PVT. LTD.', 105, 18, { align: 'center' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(80, 80, 80);
  pdf.text(
    `Official Personnel Identity Card • ${options.employeeName} (Code: ${options.employeeCode})`,
    105,
    24,
    { align: 'center' }
  );

  // Card Positions: 92mm wide x 130mm tall each
  // A4 width = 210mm. Two cards = 184mm. Margins = (210 - 184) / 3 = ~8.6mm
  const cardY = 32;
  const frontX = 9;
  const backX = 109;

  // Draw Front Card
  pdf.addImage(frontImg, 'PNG', frontX, cardY, 92, 130, undefined, 'FAST');

  // Draw Back Card
  pdf.addImage(backImg, 'PNG', backX, cardY, 92, 130, undefined, 'FAST');

  // Crop / Cut Guides (dashed lines around cards)
  pdf.setDrawColor(180, 180, 180);
  pdf.setLineWidth(0.2);
  pdf.setLineDashPattern([2, 2], 0);
  pdf.rect(frontX - 0.5, cardY - 0.5, 93, 131);
  pdf.rect(backX - 0.5, cardY - 0.5, 93, 131);

  // Labels below cards
  pdf.setLineDashPattern([], 0);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(100, 100, 100);
  pdf.text('FRONT SIDE', frontX + 46, cardY + 137, { align: 'center' });
  pdf.text('BACK SIDE', backX + 46, cardY + 137, { align: 'center' });

  // Printing Instructions Footer
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(120, 120, 120);
  pdf.text(
    'Printing Instructions: Print on A4 heavy cardstock (250-300 GSM) at 100% actual scale (do not scale/fit to page).',
    105,
    180,
    { align: 'center' }
  );
  pdf.text(
    'Cut along dashed guidelines, align back-to-back, and pouch-laminate with 250 micron thermal film.',
    105,
    185,
    { align: 'center' }
  );

  const filename = `CMK_ID_Card_${options.employeeCode || 'Employee'}_A4_Printable.pdf`;
  pdf.save(filename);
  return filename;
}

/**
 * Download a single side as high-resolution PNG (1044 x 1473 px).
 */
export async function downloadCardPng(
  element: HTMLElement,
  side: 'front' | 'back',
  employeeCode: string
): Promise<string> {
  const canvas = await captureCardCanvas(element);
  const image = canvas.toDataURL('image/png', 1.0);
  const downloadLink = document.createElement('a');
  const filename = `CMK_ID_Card_${employeeCode || 'Employee'}_${side.toUpperCase()}_92x130mm.png`;

  downloadLink.download = filename;
  downloadLink.href = image;
  document.body.appendChild(downloadLink);
  downloadLink.click();
  document.body.removeChild(downloadLink);

  return filename;
}
