import PDFDocument from 'pdfkit';
export declare const PAGE_WIDTH = 595.28;
export declare const PAGE_HEIGHT = 841.89;
export declare const MARGIN_LEFT = 45;
export declare const MARGIN_RIGHT = 45;
export declare const CONTENT_WIDTH: number;
export declare const HEADER_IMG_PATH: string;
export declare const FOOTER_IMG_PATH: string;
export declare const STAMP_IMG_PATH: string;
export declare const LOGO_IMG_PATH: string;
export declare const FONT_REGULAR_PATH: string;
export declare const FONT_BOLD_PATH: string;
/**
 * Configure standard fonts and margins on a PDFKit document
 */
export declare function setupDocFonts(doc: typeof PDFDocument.prototype): {
    fontRegular: string;
    fontBold: string;
    hasRupee: boolean;
};
/**
 * Draws the official full-width top header banner
 */
export declare function drawHeaderBanner(doc: typeof PDFDocument.prototype): number;
/**
 * Draws the official full-width bottom product footer banner
 */
export declare function drawFooterBanner(doc: typeof PDFDocument.prototype): number;
/**
 * Draws the official circular stamp with authorized signature
 */
export declare function drawStamp(doc: typeof PDFDocument.prototype, x: number, y: number, width?: number): void;
/**
 * Format currency label respecting font capability
 */
export declare function currSymbol(hasRupee: boolean): string;
