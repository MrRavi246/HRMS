export interface EmergencyContact {
  name: string;
  relation: string;
  phone: string;
}

export interface CompanyCardDetails {
  name: string;
  address: string;
  contactNo: string;
  email: string;
  website: string;
  logoUrl: string | null;
  isoLine: string;
}

export interface IdCardData {
  employeeId: string;
  fullName: string;
  salutation: 'Mr.' | 'Ms.' | null;
  employeeCode: string;
  designation: string;
  mobile: string;
  photoUrl: string;
  bloodGroup: string;
  dateOfBirth: string;
  dateOfJoining: string;
  emergencyContact: EmergencyContact;
  residentAddress: string;
  company: CompanyCardDetails;
  missingFields: string[];
  notes?: string[];
  generatedAt: string;
}
