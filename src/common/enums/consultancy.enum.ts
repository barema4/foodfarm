export enum ConsultationSpecialization {
  CROP_MANAGEMENT = 'crop_management',
  SOIL_HEALTH = 'soil_health',
  PEST_CONTROL = 'pest_control',
  IRRIGATION = 'irrigation',
  BIOGAS = 'biogas',
  ORGANIC_FARMING = 'organic_farming',
}

export enum ConsultationMode {
  VIDEO_CALL = 'video_call',
  PHONE_CALL = 'phone_call',
  FARM_VISIT = 'farm_visit',
}

export enum ConsultationStatus {
  REQUESTED = 'requested',
  CONFIRMED = 'confirmed',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  NO_SHOW = 'no_show',
}

export enum DayOfWeek {
  MONDAY = 'monday',
  TUESDAY = 'tuesday',
  WEDNESDAY = 'wednesday',
  THURSDAY = 'thursday',
  FRIDAY = 'friday',
  SATURDAY = 'saturday',
  SUNDAY = 'sunday',
}

export enum RecommendationType {
  PRODUCT = 'product',
  PRACTICE = 'practice',
  FOLLOW_UP = 'follow_up',
}
