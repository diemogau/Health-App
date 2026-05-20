export type BloodType = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'Unknown';
export type Sex = 'male' | 'female' | 'other' | 'prefer_not_to_say';
export type ActivityLevel = 'sedentary' | 'lightly_active' | 'moderately_active' | 'very_active' | 'athlete';
export type RelationType = 'self' | 'child' | 'partner' | 'parent' | 'sibling' | 'other';
export type EventType =
  | 'illness' | 'surgery' | 'hospitalization' | 'vaccine'
  | 'sports_injury' | 'medication' | 'allergy' | 'accident'
  | 'lab_result' | 'pregnancy' | 'pediatric_checkup' | 'dental' | 'other';
export type Severity = 'mild' | 'moderate' | 'severe' | 'critical';
export type MedicationStatus = 'active' | 'completed' | 'suspended' | 'as_needed';
export type ReminderType = 'medication' | 'vaccine' | 'checkup' | 'lab' | 'custom';
export type ReminderFrequency = 'once' | 'daily' | 'weekly' | 'monthly' | 'custom';

export interface User {
  id: string;
  email: string;
  full_name?: string;
  avatar_url?: string;
  created_at: string;
  updated_at: string;
}

export interface FamilyProfile {
  id: string;
  user_id: string;
  full_name: string;
  nickname?: string;
  avatar_url?: string;
  date_of_birth?: string;
  sex: Sex;
  blood_type: BloodType;
  relation_type: RelationType;
  weight_kg?: number;
  height_cm?: number;
  allergies: string[];
  chronic_conditions: string[];
  frequent_medications: string[];
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  activity_level: ActivityLevel;
  is_smoker: boolean;
  alcohol_consumption: 'none' | 'occasional' | 'moderate' | 'heavy';
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface MedicalEvent {
  id: string;
  profile_id: string;
  user_id: string;
  event_type: EventType;
  title: string;
  date: string;
  end_date?: string;
  symptoms: string[];
  diagnosis?: string;
  doctor_name?: string;
  hospital_name?: string;
  medications: string[];
  notes?: string;
  severity?: Severity;
  follow_up_date?: string;
  is_ongoing: boolean;
  tags: string[];
  attachments: Attachment[];
  created_at: string;
  updated_at: string;
}

export interface Attachment {
  id: string;
  event_id?: string;
  profile_id?: string;
  name: string;
  type: 'pdf' | 'image' | 'audio' | 'other';
  url: string;
  size_bytes?: number;
  created_at: string;
}

export interface Medication {
  id: string;
  profile_id: string;
  user_id: string;
  name: string;
  generic_name?: string;
  dose?: string;
  frequency?: string;
  start_date?: string;
  end_date?: string;
  status: MedicationStatus;
  prescribed_by?: string;
  reason?: string;
  side_effects: string[];
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface Reminder {
  id: string;
  user_id: string;
  profile_id: string;
  type: ReminderType;
  title: string;
  description?: string;
  scheduled_at: string;
  frequency: ReminderFrequency;
  is_active: boolean;
  medication_id?: string;
  created_at: string;
}

export interface LabResult {
  id: string;
  profile_id: string;
  user_id: string;
  test_name: string;
  date: string;
  lab_name?: string;
  doctor_name?: string;
  indicators: LabIndicator[];
  raw_text?: string;
  attachment_url?: string;
  notes?: string;
  ai_summary?: string;
  created_at: string;
  updated_at: string;
}

export interface LabIndicator {
  id: string;
  lab_result_id: string;
  name: string;
  value: number;
  unit: string;
  reference_min?: number;
  reference_max?: number;
  status: 'normal' | 'low' | 'high' | 'critical';
  trend?: 'up' | 'down' | 'stable';
  created_at: string;
}

export interface Vaccine {
  id: string;
  profile_id: string;
  user_id: string;
  name: string;
  date_applied?: string;
  next_dose_date?: string;
  batch_number?: string;
  administered_by?: string;
  location?: string;
  notes?: string;
  created_at: string;
}

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  profile_id?: string;
}

export interface ChatSession {
  id: string;
  user_id: string;
  profile_id?: string;
  messages: AIMessage[];
  created_at: string;
  updated_at: string;
}

export type RootStackParamList = {
  Onboarding: undefined;
  Auth: undefined;
  Login: undefined;
  Register: undefined;
  Main: undefined;
  Home: undefined;
  ProfileDetail: { profileId: string };
  CreateProfile: { profileId?: string };
  EventDetail: { eventId: string };
  CreateEvent: { profileId: string; eventType?: EventType };
  LabResultDetail: { labResultId: string };
  CreateLabResult: { profileId: string };
  MedicationDetail: { medicationId: string };
  CreateMedication: { profileId: string };
  AICopilot: { profileId?: string };
  EmergencyQR: { profileId: string };
  PreConsult: { profileId: string };
  Settings: undefined;
  ProfileSettings: undefined;
};
