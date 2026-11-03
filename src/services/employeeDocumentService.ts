import { api, API_BASE_URL, ApiResponse } from './api';
import {
  DocumentType,
  EmployeeDocument,
  EmployeeDocumentsResponse,
} from '../types/documents';

export const employeeDocumentService = {
  /**
   * Fetch documents, mandatory checklist, and metrics for an employee
   */
  async getDocuments(
    employeeId: string = 'me',
    params?: { status?: string; typeId?: string; expiring?: string }
  ): Promise<ApiResponse<EmployeeDocumentsResponse>> {
    const route = employeeId === 'me' ? '/me/documents' : `/employees/${employeeId}/documents`;
    const response = await api.get<ApiResponse<EmployeeDocumentsResponse>>(route, { params });
    return response.data;
  },

  /**
   * Upload a new employee document with multipart file
   */
  async uploadDocument(
    employeeId: string = 'me',
    formData: FormData,
    onProgress?: (progress: number) => void
  ): Promise<ApiResponse<EmployeeDocument>> {
    const route = employeeId === 'me' ? '/me/documents' : `/employees/${employeeId}/documents`;
    const response = await api.post<ApiResponse<EmployeeDocument>>(route, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(percent);
        }
      },
    });
    return response.data;
  },

  /**
   * Replace document file or edit metadata
   */
  async replaceDocument(
    employeeId: string = 'me',
    docId: string,
    formData: FormData,
    onProgress?: (progress: number) => void
  ): Promise<ApiResponse<EmployeeDocument>> {
    const route = employeeId === 'me' ? `/me/documents/${docId}` : `/employees/${employeeId}/documents/${docId}`;
    const response = await api.put<ApiResponse<EmployeeDocument>>(route, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(percent);
        }
      },
    });
    return response.data;
  },

  /**
   * Soft delete a document
   */
  async deleteDocument(
    employeeId: string = 'me',
    docId: string
  ): Promise<ApiResponse<{ success: boolean; message: string }>> {
    const route = employeeId === 'me' ? `/me/documents/${docId}` : `/employees/${employeeId}/documents/${docId}`;
    const response = await api.delete<ApiResponse<{ success: boolean; message: string }>>(route);
    return response.data;
  },

  /**
   * Verify or reject a document (HR Only)
   */
  async verifyDocument(
    employeeId: string,
    docId: string,
    status: 'VERIFIED' | 'REJECTED',
    rejectionReason?: string
  ): Promise<ApiResponse<EmployeeDocument>> {
    const route = `/employees/${employeeId}/documents/${docId}/verify`;
    const response = await api.patch<ApiResponse<EmployeeDocument>>(route, {
      status,
      rejectionReason,
    });
    return response.data;
  },

  /**
   * Fetch active document types master list
   */
  async getDocumentTypes(): Promise<ApiResponse<DocumentType[]>> {
    const response = await api.get<ApiResponse<DocumentType[]>>('/document-types');
    return response.data;
  },

  /**
   * Build authenticated download URL (with Bearer token in query for <img>, <iframe>, or window.open)
   */
  getDownloadUrl(employeeId: string = 'me', docId: string, inline: boolean = false): string {
    const token = typeof window !== 'undefined' ? localStorage.getItem('hrms_auth_token') : '';
    const route = employeeId === 'me' ? `/me/documents/${docId}/download` : `/employees/${employeeId}/documents/${docId}/download`;
    const query = new URLSearchParams();
    if (inline) query.set('inline', 'true');
    if (token) query.set('token', token);
    const queryString = query.toString();
    return `${API_BASE_URL}${route}${queryString ? `?${queryString}` : ''}`;
  },

  /**
   * Trigger download directly via authenticated blob request
   */
  async downloadFile(employeeId: string = 'me', docId: string, fallbackFileName: string): Promise<void> {
    const route = employeeId === 'me' ? `/me/documents/${docId}/download` : `/employees/${employeeId}/documents/${docId}/download`;
    const response = await api.get(route, { responseType: 'blob' });
    const blob = new Blob([response.data], { type: (response.headers['content-type'] as string) || undefined });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fallbackFileName);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};

