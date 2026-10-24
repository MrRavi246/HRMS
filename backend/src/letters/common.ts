import PDFDocument from 'pdfkit';
import path from 'path';
import fs from 'fs';

export const PAGE_WIDTH = 595.28;  // A4 width in pt
export const PAGE_HEIGHT = 841.89; // A4 height in pt

export const MARGIN_LEFT = 45;
export const MARGIN_RIGHT = 45;
export const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT; // 505.28 pt

// Paths to letterhead assets and fonts
const ASSETS_DIR = path.resolve(process.cwd(), 'assets');
export const HEADER_IMG_PATH = path.join(ASSETS_DIR, 'letterhead', 'header.png');
export const FOOTER_IMG_PATH = path.join(ASSETS_DIR, 'letterhead', 'footer.png');
export const STAMP_IMG_PATH = path.join(ASSETS_DIR, 'letterhead', 'stamp.png');
export const LOGO_IMG_PATH = path.join(ASSETS_DIR, 'letterhead', 'logo.png');

export const FONT_REGULAR_PATH = path.join(ASSETS_DIR, 'fonts', 'NotoSans-Regular.ttf');
export const FONT_BOLD_PATH = path.join(ASSETS_DIR, 'fonts', 'NotoSans-Bold.ttf');

/**
 * Configure standard fonts and margins on a PDFKit document
 */
export function setupDocFonts(doc: typeof PDFDocument.prototype): { fontRegular: string; fontBold: string; hasRupee: boolean } {
  let hasRupee = false;
  let fontRegular = 'Helvetica';
  let fontBold = 'Helvetica-Bold';

  if (fs.existsSync(FONT_REGULAR_PATH) && fs.existsSync(FONT_BOLD_PATH)) {
    try {
      doc.registerFont('CustomRegular', FONT_REGULAR_PATH);
      doc.registerFont('CustomBold', FONT_BOLD_PATH);
      fontRegular = 'CustomRegular';
      fontBold = 'CustomBold';
      hasRupee = true;
    } catch {
      fontRegular = 'Helvetica';
      fontBold = 'Helvetica-Bold';
      hasRupee = false;
    }
  }

  return { fontRegular, fontBold, hasRupee };
}

/**
 * Draws the official full-width top header banner
 */
export function drawHeaderBanner(doc: typeof PDFDocument.prototype) {
  if (fs.existsSync(HEADER_IMG_PATH)) {
    // 1655 x 322 aspect ratio -> height ~115pt across full 595.28pt page
    const bannerHeight = (PAGE_WIDTH * 322) / 1655;
    doc.image(HEADER_IMG_PATH, 0, 0, { width: PAGE_WIDTH, height: bannerHeight });
    return bannerHeight;
  }
  return 40;
}

/**
 * Draws the official full-width bottom product footer banner
 */
export function drawFooterBanner(doc: typeof PDFDocument.prototype) {
  if (fs.existsSync(FOOTER_IMG_PATH)) {
    // 1655 x 386 aspect ratio -> height ~138pt across full 595.28pt page
    const footerHeight = (PAGE_WIDTH * 386) / 1655;
    const yPos = PAGE_HEIGHT - footerHeight;
    doc.image(FOOTER_IMG_PATH, 0, yPos, { width: PAGE_WIDTH, height: footerHeight });
    return footerHeight;
  }
  return 30;
}

/**
 * Draws the official circular stamp with authorized signature
 */
export function drawStamp(doc: typeof PDFDocument.prototype, x: number, y: number, width: number = 95) {
  if (fs.existsSync(STAMP_IMG_PATH)) {
    doc.image(STAMP_IMG_PATH, x, y, { width });
  }
}

/**
 * Format currency label respecting font capability
 */
export function currSymbol(hasRupee: boolean): string {
  return hasRupee ? '₹' : 'Rs.';
}
