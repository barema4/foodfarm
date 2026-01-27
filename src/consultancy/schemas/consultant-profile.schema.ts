import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { ConsultationSpecialization, DayOfWeek } from '../../common/enums';

export type ConsultantProfileDocument = ConsultantProfile & Document;

@Schema({ _id: false })
export class Qualification {
  @Prop({ required: true })
  title: string;

  @Prop({ required: true })
  institution: string;

  @Prop()
  yearObtained?: number;

  @Prop()
  certificateUrl?: string;
}

export const QualificationSchema = SchemaFactory.createForClass(Qualification);

@Schema({ _id: false })
export class TimeSlot {
  @Prop({ required: true })
  startTime: string;

  @Prop({ required: true })
  endTime: string;
}

export const TimeSlotSchema = SchemaFactory.createForClass(TimeSlot);

@Schema({ _id: false })
export class WeeklySchedule {
  @Prop({ type: String, enum: DayOfWeek, required: true })
  day: DayOfWeek;

  @Prop({ type: [TimeSlotSchema], default: [] })
  timeSlots: TimeSlot[];

  @Prop({ default: true })
  isAvailable: boolean;
}

export const WeeklyScheduleSchema =
  SchemaFactory.createForClass(WeeklySchedule);

@Schema({ _id: false })
export class BlockedDate {
  @Prop({ required: true })
  date: Date;

  @Prop()
  reason?: string;
}

export const BlockedDateSchema = SchemaFactory.createForClass(BlockedDate);

@Schema({ timestamps: true })
export class ConsultantProfile {
  @Prop({
    type: Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
    index: true,
  })
  user: Types.ObjectId;

  @Prop({
    type: [String],
    enum: ConsultationSpecialization,
    required: true,
    index: true,
  })
  specializations: ConsultationSpecialization[];

  @Prop({ type: [QualificationSchema], default: [] })
  qualifications: Qualification[];

  @Prop({ required: true, min: 0 })
  experienceYears: number;

  @Prop({ required: true })
  bio: string;

  @Prop({ required: true, min: 0 })
  hourlyRate: number;

  @Prop({ type: [String], default: ['English'] })
  languages: string[];

  @Prop({ type: [WeeklyScheduleSchema], default: [] })
  weeklySchedule: WeeklySchedule[];

  @Prop({ type: [BlockedDateSchema], default: [] })
  blockedDates: BlockedDate[];

  @Prop({ default: 3, min: 1 })
  maxBookingsPerDay: number;

  @Prop({ default: 60, min: 15 })
  sessionDurationMinutes: number;

  @Prop({ default: 0, min: 0, max: 5 })
  averageRating: number;

  @Prop({ default: 0, min: 0 })
  totalRatings: number;

  @Prop({ default: 0, min: 0 })
  totalSessions: number;

  @Prop({ default: 0, min: 0 })
  completedSessions: number;

  @Prop()
  profileImage?: string;

  @Prop({ default: true, index: true })
  isActive: boolean;

  @Prop({ default: true })
  acceptingBookings: boolean;

  @Prop()
  videoCallLink?: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  approvedBy?: Types.ObjectId;

  @Prop()
  approvedAt?: Date;
}

export const ConsultantProfileSchema =
  SchemaFactory.createForClass(ConsultantProfile);

ConsultantProfileSchema.index({ specializations: 1, isActive: 1 });
ConsultantProfileSchema.index({ averageRating: -1, isActive: 1 });
ConsultantProfileSchema.index({ hourlyRate: 1 });
