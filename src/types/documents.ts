export interface DocumentType {
  id: string;
  companyId?: string | null;
  name: string;
  code: string;
  description?: string | null;
  isMandatory: boolean;
  hasExpiryDate: boolean;
  hasDocumentNumber: boolean;
  allowedFormats: string;
  isActive: boolean;
  sortOrder: number;
}

export interface EmployeeDocument {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  documentTypeId: string;
  documentTypeName: string;
  documentTypeCode: string;
  title: string;
  documentNumber: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  fileName: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  sizeFormatted: string;
  uploadedById: string | null;
  uploadedByRole: 'EMPLOYEE' | 'HR';
  uploadedByName: string | null;
  status: 'PENDING' | 'VERIFIED' | 'REJECTED';
  rejectionReason: string | null;
  verifiedById: string | null;
  verifiedByName: string | null;
  verifiedAt: string | null;
  version: number;
  isExpired: boolean;
  isExpiringSoon: boolean;
  daysUntilExpiry: number | null;
  createdAt: string;
  updatedAt: string;
  downloadUrl: string;
  viewUrl: string;
  documentType: {
    id: string;
    name: string;
    code: string;
    isMandatory: boolean;
    hasExpiryDate: boolean;
    hasDocumentNumber: boolean;
    allowedFormats: string;
  };
}

export interface MandatoryChecklistItem {
  typeId: string;
  name: string;
  code: string;
  allowedFormats: string;
  hasDocumentNumber: boolean;
  hasExpiryDate: boolean;
  isUploaded: boolean;
  status: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'NOT_UPLOADED';
  document: EmployeeDocument | null;
}

export interface DocumentMetrics {
  totalDocuments: number;
  verifiedDocuments: number;
  pendingDocuments: number;
  rejectedDocuments: number;
  expiredDocuments: number;
  expiringSoonDocuments: number;
  mandatoryUploaded: number;
  mandatoryTotal: number;
  completionPercentage: number;
}

export interface EmployeeDocumentsResponse {
  employee: {
    id: string;
    employeeCode: string;
    name: string;
    department?: string;
    designation?: string;
  };
  documents: EmployeeDocument[];
  mandatoryChecklist: MandatoryChecklistItem[];
  metrics: DocumentMetrics;
}

