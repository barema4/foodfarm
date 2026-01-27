import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  ConsultantProfile,
  ConsultantProfileDocument,
} from './schemas/consultant-profile.schema';
import {
  ConsultationBooking,
  ConsultationBookingDocument,
} from './schemas/consultation-booking.schema';
import {
  SessionNotes,
  SessionNotesDocument,
} from './schemas/session-notes.schema';
import { UsersService } from '../users/users.service';
import { EmailService } from '../email';
import { ConsultationStatus, DayOfWeek, Role } from '../common/enums';
import { PaginatedResult } from '../common/dto';
import { ConsultantFilterDto } from './dto/consultant-filter.dto';
import { BookingFilterDto } from './dto/booking-filter.dto';
import { CreateConsultantProfileDto } from './dto/create-consultant-profile.dto';
import { UpdateConsultantProfileDto } from './dto/update-consultant-profile.dto';
import { CreateConsultationBookingDto } from './dto/create-booking.dto';
import { CreateSessionNotesDto } from './dto/create-session-notes.dto';
import { RateSessionDto } from './dto/rate-session.dto';
import { SetAvailabilityDto } from './dto/availability.dto';
import { BlockDatesDto } from './dto/availability.dto';

@Injectable()
export class ConsultancyService {
  private readonly logger = new Logger(ConsultancyService.name);

  private readonly VALID_TRANSITIONS: Record<
    ConsultationStatus,
    ConsultationStatus[]
  > = {
    [ConsultationStatus.REQUESTED]: [
      ConsultationStatus.CONFIRMED,
      ConsultationStatus.CANCELLED,
    ],
    [ConsultationStatus.CONFIRMED]: [
      ConsultationStatus.IN_PROGRESS,
      ConsultationStatus.CANCELLED,
      ConsultationStatus.NO_SHOW,
    ],
    [ConsultationStatus.IN_PROGRESS]: [ConsultationStatus.COMPLETED],
    [ConsultationStatus.COMPLETED]: [],
    [ConsultationStatus.CANCELLED]: [],
    [ConsultationStatus.NO_SHOW]: [],
  };

  constructor(
    @InjectModel(ConsultantProfile.name)
    private profileModel: Model<ConsultantProfileDocument>,
    @InjectModel(ConsultationBooking.name)
    private bookingModel: Model<ConsultationBookingDocument>,
    @InjectModel(SessionNotes.name)
    private sessionNotesModel: Model<SessionNotesDocument>,
    private readonly usersService: UsersService,
    private readonly emailService: EmailService,
  ) {}

  // ==================== CONSULTANT PROFILE ====================

  async createProfile(
    userId: string,
    dto: CreateConsultantProfileDto,
  ): Promise<ConsultantProfileDocument> {
    const existing = await this.profileModel.findOne({
      user: new Types.ObjectId(userId),
    });
    if (existing) {
      throw new ConflictException('Consultant profile already exists');
    }

    const profile = new this.profileModel({
      user: new Types.ObjectId(userId),
      ...dto,
    });

    const saved = await profile.save();

    // Add CONSULTANT role to user
    await this.usersService.updateRole(userId, Role.CONSULTANT);

    return saved;
  }

  async getProfile(profileId: string): Promise<ConsultantProfileDocument> {
    const profile = await this.profileModel
      .findById(profileId)
      .populate('user', 'firstName lastName email phone');

    if (!profile) {
      throw new NotFoundException('Consultant profile not found');
    }

    return profile;
  }

  async getMyProfile(userId: string): Promise<ConsultantProfileDocument> {
    const profile = await this.profileModel
      .findOne({ user: new Types.ObjectId(userId) })
      .populate('user', 'firstName lastName email phone');

    if (!profile) {
      throw new NotFoundException('Consultant profile not found');
    }

    return profile;
  }

  async updateProfile(
    userId: string,
    dto: UpdateConsultantProfileDto,
  ): Promise<ConsultantProfileDocument> {
    const profile = await this.profileModel.findOneAndUpdate(
      { user: new Types.ObjectId(userId) },
      { $set: dto },
      { new: true },
    );

    if (!profile) {
      throw new NotFoundException('Consultant profile not found');
    }

    return profile;
  }

  async findAllConsultants(
    filterDto: ConsultantFilterDto,
  ): Promise<PaginatedResult<ConsultantProfileDocument>> {
    const {
      page = 1,
      limit = 10,
      sortBy = 'averageRating',
      sortOrder = 'desc',
      search,
      specialization,
      minRating,
      language,
    } = filterDto;

    const skip = (page - 1) * limit;
    const query: Record<string, unknown> = {
      isActive: true,
      acceptingBookings: true,
    };

    if (specialization) {
      query.specializations = specialization;
    }

    if (minRating) {
      query.averageRating = { $gte: minRating };
    }

    if (language) {
      query.languages = { $regex: language, $options: 'i' };
    }

    if (search) {
      query.$or = [{ bio: { $regex: search, $options: 'i' } }];
    }

    const sort: Record<string, 1 | -1> = {
      [sortBy]: sortOrder === 'asc' ? 1 : -1,
    };

    const [data, total] = await Promise.all([
      this.profileModel
        .find(query)
        .populate('user', 'firstName lastName email phone')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .exec(),
      this.profileModel.countDocuments(query),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  // ==================== AVAILABILITY ====================

  async setAvailability(
    userId: string,
    dto: SetAvailabilityDto,
  ): Promise<ConsultantProfileDocument> {
    const updateData: Record<string, unknown> = {
      weeklySchedule: dto.weeklySchedule,
    };

    if (dto.maxBookingsPerDay !== undefined) {
      updateData.maxBookingsPerDay = dto.maxBookingsPerDay;
    }
    if (dto.sessionDurationMinutes !== undefined) {
      updateData.sessionDurationMinutes = dto.sessionDurationMinutes;
    }

    const profile = await this.profileModel.findOneAndUpdate(
      { user: new Types.ObjectId(userId) },
      { $set: updateData },
      { new: true },
    );

    if (!profile) {
      throw new NotFoundException('Consultant profile not found');
    }

    return profile;
  }

  async blockDates(
    userId: string,
    dto: BlockDatesDto,
  ): Promise<ConsultantProfileDocument> {
    const blockedDates = dto.dates.map((date) => ({
      date: new Date(date),
      reason: dto.reason,
    }));

    const profile = await this.profileModel.findOneAndUpdate(
      { user: new Types.ObjectId(userId) },
      { $push: { blockedDates: { $each: blockedDates } } },
      { new: true },
    );

    if (!profile) {
      throw new NotFoundException('Consultant profile not found');
    }

    return profile;
  }

  async checkAvailability(
    consultantId: string,
    date: Date,
    time: string,
    durationMinutes: number,
  ): Promise<boolean> {
    const profile = await this.profileModel.findById(consultantId);
    if (!profile || !profile.isActive || !profile.acceptingBookings) {
      return false;
    }

    // Check blocked dates
    const dateStr = date.toISOString().split('T')[0];
    const isBlocked = profile.blockedDates.some(
      (bd) => bd.date.toISOString().split('T')[0] === dateStr,
    );
    if (isBlocked) {
      return false;
    }

    // Check day of week schedule
    const days = [
      DayOfWeek.SUNDAY,
      DayOfWeek.MONDAY,
      DayOfWeek.TUESDAY,
      DayOfWeek.WEDNESDAY,
      DayOfWeek.THURSDAY,
      DayOfWeek.FRIDAY,
      DayOfWeek.SATURDAY,
    ];
    const dayOfWeek = days[date.getDay()];
    const schedule = profile.weeklySchedule.find((s) => s.day === dayOfWeek);

    if (!schedule || !schedule.isAvailable) {
      return false;
    }

    // Check time fits within a time slot
    const requestedStart = this.timeToMinutes(time);
    const requestedEnd = requestedStart + durationMinutes;
    const fitsSlot = schedule.timeSlots.some((slot) => {
      const slotStart = this.timeToMinutes(slot.startTime);
      const slotEnd = this.timeToMinutes(slot.endTime);
      return requestedStart >= slotStart && requestedEnd <= slotEnd;
    });

    if (!fitsSlot) {
      return false;
    }

    // Check max bookings per day
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const bookingsOnDay = await this.bookingModel.countDocuments({
      consultant: new Types.ObjectId(consultantId),
      scheduledDate: { $gte: startOfDay, $lte: endOfDay },
      status: {
        $nin: [ConsultationStatus.CANCELLED, ConsultationStatus.NO_SHOW],
      },
    });

    if (bookingsOnDay >= profile.maxBookingsPerDay) {
      return false;
    }

    return true;
  }

  private timeToMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  // ==================== BOOKINGS ====================

  async createBooking(
    farmerId: string,
    dto: CreateConsultationBookingDto,
  ): Promise<ConsultationBookingDocument> {
    const profile = await this.profileModel
      .findById(dto.consultantId)
      .populate('user', 'firstName lastName email');

    if (!profile) {
      throw new NotFoundException('Consultant not found');
    }

    if (!profile.isActive || !profile.acceptingBookings) {
      throw new BadRequestException(
        'Consultant is not currently accepting bookings',
      );
    }

    const scheduledDate = new Date(dto.scheduledDate);
    const isAvailable = await this.checkAvailability(
      dto.consultantId,
      scheduledDate,
      dto.scheduledTime,
      dto.durationMinutes,
    );

    if (!isAvailable) {
      throw new BadRequestException(
        'Consultant is not available at the requested time',
      );
    }

    const consultantUser = profile.user as unknown as {
      firstName: string;
      lastName: string;
      email?: string;
    };

    const paymentAmount = profile.hourlyRate * (dto.durationMinutes / 60);

    const booking = new this.bookingModel({
      farmer: new Types.ObjectId(farmerId),
      consultant: new Types.ObjectId(dto.consultantId),
      consultantName: `${consultantUser.firstName} ${consultantUser.lastName}`,
      mode: dto.mode,
      scheduledDate,
      scheduledTime: dto.scheduledTime,
      durationMinutes: dto.durationMinutes,
      topic: dto.topic,
      description: dto.description,
      cropTypes: dto.cropTypes || [],
      farmLocation: dto.farmLocation,
      contactPhone: dto.contactPhone,
      status: ConsultationStatus.REQUESTED,
      statusHistory: [
        {
          status: ConsultationStatus.REQUESTED,
          timestamp: new Date(),
          updatedBy: new Types.ObjectId(farmerId),
        },
      ],
      payment: {
        amount: paymentAmount,
      },
    });

    const saved = await booking.save();

    // Update total sessions count
    await this.profileModel.findByIdAndUpdate(dto.consultantId, {
      $inc: { totalSessions: 1 },
    });

    // Send email notification to consultant
    if (consultantUser.email) {
      this.emailService
        .sendMail({
          to: consultantUser.email,
          subject: `New Consultation Booking - ${saved.bookingNumber}`,
          html: `<p>You have a new consultation booking request.</p>
                 <p><strong>Topic:</strong> ${dto.topic}</p>
                 <p><strong>Date:</strong> ${dto.scheduledDate}</p>
                 <p><strong>Time:</strong> ${dto.scheduledTime}</p>`,
        })
        .catch((err) =>
          this.logger.error('Failed to send booking notification', err),
        );
    }

    return saved;
  }

  async getBooking(bookingId: string): Promise<ConsultationBookingDocument> {
    const booking = await this.bookingModel
      .findById(bookingId)
      .populate('farmer', 'firstName lastName email phone')
      .populate('consultant');

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    return booking;
  }

  async getMyBookings(
    userId: string,
    filterDto: BookingFilterDto,
  ): Promise<PaginatedResult<ConsultationBookingDocument>> {
    const {
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      status,
      startDate,
      endDate,
    } = filterDto;

    const skip = (page - 1) * limit;
    const query: Record<string, unknown> = {
      farmer: new Types.ObjectId(userId),
    };

    if (status) {
      query.status = status;
    }
    if (startDate || endDate) {
      query.scheduledDate = {};
      if (startDate) {
        (query.scheduledDate as Record<string, unknown>).$gte = new Date(
          startDate,
        );
      }
      if (endDate) {
        (query.scheduledDate as Record<string, unknown>).$lte = new Date(
          endDate,
        );
      }
    }

    const sort: Record<string, 1 | -1> = {
      [sortBy]: sortOrder === 'asc' ? 1 : -1,
    };

    const [data, total] = await Promise.all([
      this.bookingModel
        .find(query)
        .populate('consultant')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .exec(),
      this.bookingModel.countDocuments(query),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  async getConsultantBookings(
    userId: string,
    filterDto: BookingFilterDto,
  ): Promise<PaginatedResult<ConsultationBookingDocument>> {
    const profile = await this.profileModel.findOne({
      user: new Types.ObjectId(userId),
    });

    if (!profile) {
      throw new NotFoundException('Consultant profile not found');
    }

    const {
      page = 1,
      limit = 10,
      sortBy = 'scheduledDate',
      sortOrder = 'asc',
      status,
      startDate,
      endDate,
    } = filterDto;

    const skip = (page - 1) * limit;
    const query: Record<string, unknown> = {
      consultant: profile._id,
    };

    if (status) {
      query.status = status;
    }
    if (startDate || endDate) {
      query.scheduledDate = {};
      if (startDate) {
        (query.scheduledDate as Record<string, unknown>).$gte = new Date(
          startDate,
        );
      }
      if (endDate) {
        (query.scheduledDate as Record<string, unknown>).$lte = new Date(
          endDate,
        );
      }
    }

    const sort: Record<string, 1 | -1> = {
      [sortBy]: sortOrder === 'asc' ? 1 : -1,
    };

    const [data, total] = await Promise.all([
      this.bookingModel
        .find(query)
        .populate('farmer', 'firstName lastName email phone')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .exec(),
      this.bookingModel.countDocuments(query),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  async updateBookingStatus(
    bookingId: string,
    newStatus: ConsultationStatus,
    updatedById: string,
    note?: string,
  ): Promise<ConsultationBookingDocument> {
    const booking = await this.bookingModel.findById(bookingId);

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    const validTransitions = this.VALID_TRANSITIONS[booking.status];
    if (!validTransitions.includes(newStatus)) {
      throw new BadRequestException(
        `Cannot transition from ${booking.status} to ${newStatus}`,
      );
    }

    booking.status = newStatus;
    booking.statusHistory.push({
      status: newStatus,
      timestamp: new Date(),
      note,
      updatedBy: new Types.ObjectId(updatedById),
    });

    if (newStatus === ConsultationStatus.IN_PROGRESS) {
      booking.startedAt = new Date();
    }

    if (newStatus === ConsultationStatus.COMPLETED) {
      booking.completedAt = new Date();
      if (booking.startedAt) {
        booking.actualDuration = Math.round(
          (booking.completedAt.getTime() - booking.startedAt.getTime()) / 60000,
        );
      }
      // Increment completed sessions
      await this.profileModel.findByIdAndUpdate(booking.consultant, {
        $inc: { completedSessions: 1 },
      });
    }

    if (newStatus === ConsultationStatus.CANCELLED) {
      booking.cancelledAt = new Date();
      booking.cancelledBy = new Types.ObjectId(updatedById);
      booking.cancelReason = note;
    }

    return booking.save();
  }

  async cancelBooking(
    bookingId: string,
    userId: string,
    reason?: string,
  ): Promise<ConsultationBookingDocument> {
    const booking = await this.bookingModel.findById(bookingId);

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    // Farmers can cancel from REQUESTED or CONFIRMED
    if (
      booking.farmer.toString() === userId &&
      ![ConsultationStatus.REQUESTED, ConsultationStatus.CONFIRMED].includes(
        booking.status,
      )
    ) {
      throw new BadRequestException(
        'Cannot cancel booking in its current status',
      );
    }

    return this.updateBookingStatus(
      bookingId,
      ConsultationStatus.CANCELLED,
      userId,
      reason,
    );
  }

  // ==================== RATINGS ====================

  async rateSession(
    bookingId: string,
    farmerId: string,
    dto: RateSessionDto,
  ): Promise<ConsultationBookingDocument> {
    const booking = await this.bookingModel.findById(bookingId);

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.farmer.toString() !== farmerId) {
      throw new ForbiddenException('You can only rate your own sessions');
    }

    if (booking.status !== ConsultationStatus.COMPLETED) {
      throw new BadRequestException('Can only rate completed sessions');
    }

    if (booking.rating) {
      throw new ConflictException('Session already rated');
    }

    booking.rating = dto.rating;
    booking.review = dto.review;
    booking.ratedAt = new Date();

    await booking.save();

    // Update consultant average rating
    await this.updateConsultantRating(booking.consultant.toString());

    return booking;
  }

  private async updateConsultantRating(consultantId: string): Promise<void> {
    const ratings = await this.bookingModel.aggregate([
      {
        $match: {
          consultant: new Types.ObjectId(consultantId),
          rating: { $exists: true, $ne: null },
        },
      },
      {
        $group: {
          _id: null,
          averageRating: { $avg: '$rating' },
          totalRatings: { $sum: 1 },
        },
      },
    ]);

    if (ratings.length > 0) {
      await this.profileModel.findByIdAndUpdate(consultantId, {
        averageRating: Math.round(ratings[0].averageRating * 10) / 10,
        totalRatings: ratings[0].totalRatings,
      });
    }
  }

  // ==================== SESSION NOTES ====================

  async createSessionNotes(
    consultantUserId: string,
    dto: CreateSessionNotesDto,
  ): Promise<SessionNotesDocument> {
    const booking = await this.bookingModel.findById(dto.bookingId);

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.status !== ConsultationStatus.COMPLETED) {
      throw new BadRequestException('Can only add notes to completed sessions');
    }

    // Verify the consultant owns this booking
    const profile = await this.profileModel.findOne({
      user: new Types.ObjectId(consultantUserId),
    });

    if (!profile || booking.consultant.toString() !== profile._id.toString()) {
      throw new ForbiddenException(
        'You can only add notes to your own sessions',
      );
    }

    const existing = await this.sessionNotesModel.findOne({
      booking: new Types.ObjectId(dto.bookingId),
    });

    if (existing) {
      throw new ConflictException(
        'Session notes already exist for this booking',
      );
    }

    const notes = new this.sessionNotesModel({
      booking: new Types.ObjectId(dto.bookingId),
      consultant: profile._id,
      farmer: booking.farmer,
      summary: dto.summary,
      detailedNotes: dto.detailedNotes,
      keyObservations: dto.keyObservations || [],
      recommendations: dto.recommendations || [],
      productRecommendations: dto.productRecommendations || [],
      followUpActions: dto.followUpActions || [],
      nextFollowUpDate: dto.nextFollowUpDate
        ? new Date(dto.nextFollowUpDate)
        : undefined,
      attachments: dto.attachments || [],
      createdBy: new Types.ObjectId(consultantUserId),
    });

    return notes.save();
  }

  async getSessionNotes(notesId: string): Promise<SessionNotesDocument> {
    const notes = await this.sessionNotesModel
      .findById(notesId)
      .populate('booking')
      .populate('consultant')
      .populate('farmer', 'firstName lastName email phone');

    if (!notes) {
      throw new NotFoundException('Session notes not found');
    }

    return notes;
  }

  async getMyNotes(
    userId: string,
    page = 1,
    limit = 10,
  ): Promise<PaginatedResult<SessionNotesDocument>> {
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.sessionNotesModel
        .find({ farmer: new Types.ObjectId(userId) })
        .populate('booking', 'bookingNumber topic scheduledDate consultantName')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.sessionNotesModel.countDocuments({
        farmer: new Types.ObjectId(userId),
      }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  async getConsultantNotes(
    userId: string,
    page = 1,
    limit = 10,
  ): Promise<PaginatedResult<SessionNotesDocument>> {
    const profile = await this.profileModel.findOne({
      user: new Types.ObjectId(userId),
    });

    if (!profile) {
      throw new NotFoundException('Consultant profile not found');
    }

    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.sessionNotesModel
        .find({ consultant: profile._id })
        .populate('booking', 'bookingNumber topic scheduledDate')
        .populate('farmer', 'firstName lastName')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.sessionNotesModel.countDocuments({ consultant: profile._id }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  // ==================== ADMIN ====================

  async approveConsultant(
    consultantId: string,
    adminId: string,
  ): Promise<ConsultantProfileDocument> {
    const profile = await this.profileModel.findByIdAndUpdate(
      consultantId,
      {
        isActive: true,
        approvedBy: new Types.ObjectId(adminId),
        approvedAt: new Date(),
      },
      { new: true },
    );

    if (!profile) {
      throw new NotFoundException('Consultant profile not found');
    }

    return profile;
  }

  async suspendConsultant(
    consultantId: string,
  ): Promise<ConsultantProfileDocument> {
    const profile = await this.profileModel.findByIdAndUpdate(
      consultantId,
      { isActive: false, acceptingBookings: false },
      { new: true },
    );

    if (!profile) {
      throw new NotFoundException('Consultant profile not found');
    }

    return profile;
  }

  async findAllConsultantsAdmin(
    filterDto: ConsultantFilterDto,
  ): Promise<PaginatedResult<ConsultantProfileDocument>> {
    const {
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      search,
      specialization,
    } = filterDto;

    const skip = (page - 1) * limit;
    const query: Record<string, unknown> = {};

    if (specialization) {
      query.specializations = specialization;
    }

    if (search) {
      query.$or = [{ bio: { $regex: search, $options: 'i' } }];
    }

    const sort: Record<string, 1 | -1> = {
      [sortBy]: sortOrder === 'asc' ? 1 : -1,
    };

    const [data, total] = await Promise.all([
      this.profileModel
        .find(query)
        .populate('user', 'firstName lastName email phone')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .exec(),
      this.profileModel.countDocuments(query),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  async findAllBookingsAdmin(
    filterDto: BookingFilterDto,
  ): Promise<PaginatedResult<ConsultationBookingDocument>> {
    const {
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      status,
      startDate,
      endDate,
    } = filterDto;

    const skip = (page - 1) * limit;
    const query: Record<string, unknown> = {};

    if (status) {
      query.status = status;
    }
    if (startDate || endDate) {
      query.scheduledDate = {};
      if (startDate) {
        (query.scheduledDate as Record<string, unknown>).$gte = new Date(
          startDate,
        );
      }
      if (endDate) {
        (query.scheduledDate as Record<string, unknown>).$lte = new Date(
          endDate,
        );
      }
    }

    const sort: Record<string, 1 | -1> = {
      [sortBy]: sortOrder === 'asc' ? 1 : -1,
    };

    const [data, total] = await Promise.all([
      this.bookingModel
        .find(query)
        .populate('farmer', 'firstName lastName email phone')
        .populate('consultant')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .exec(),
      this.bookingModel.countDocuments(query),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  async getConsultantStats(userId: string): Promise<{
    totalSessions: number;
    completedSessions: number;
    averageRating: number;
    totalRatings: number;
    totalEarnings: number;
    upcomingBookings: number;
  }> {
    const profile = await this.profileModel.findOne({
      user: new Types.ObjectId(userId),
    });

    if (!profile) {
      throw new NotFoundException('Consultant profile not found');
    }

    const [earningsResult, upcomingCount] = await Promise.all([
      this.bookingModel.aggregate([
        {
          $match: {
            consultant: profile._id,
            status: ConsultationStatus.COMPLETED,
          },
        },
        {
          $group: {
            _id: null,
            totalEarnings: { $sum: '$payment.amount' },
          },
        },
      ]),
      this.bookingModel.countDocuments({
        consultant: profile._id,
        status: {
          $in: [ConsultationStatus.REQUESTED, ConsultationStatus.CONFIRMED],
        },
        scheduledDate: { $gte: new Date() },
      }),
    ]);

    return {
      totalSessions: profile.totalSessions,
      completedSessions: profile.completedSessions,
      averageRating: profile.averageRating,
      totalRatings: profile.totalRatings,
      totalEarnings: earningsResult[0]?.totalEarnings || 0,
      upcomingBookings: upcomingCount,
    };
  }

  async getPlatformStats(): Promise<{
    totalConsultants: number;
    activeConsultants: number;
    totalBookings: number;
    completedBookings: number;
    totalRevenue: number;
    averagePlatformRating: number;
  }> {
    const [
      totalConsultants,
      activeConsultants,
      totalBookings,
      completedBookings,
      revenueResult,
      ratingResult,
    ] = await Promise.all([
      this.profileModel.countDocuments(),
      this.profileModel.countDocuments({ isActive: true }),
      this.bookingModel.countDocuments(),
      this.bookingModel.countDocuments({
        status: ConsultationStatus.COMPLETED,
      }),
      this.bookingModel.aggregate([
        { $match: { status: ConsultationStatus.COMPLETED } },
        { $group: { _id: null, total: { $sum: '$payment.amount' } } },
      ]),
      this.bookingModel.aggregate([
        { $match: { rating: { $exists: true, $ne: null } } },
        { $group: { _id: null, avg: { $avg: '$rating' } } },
      ]),
    ]);

    return {
      totalConsultants,
      activeConsultants,
      totalBookings,
      completedBookings,
      totalRevenue: revenueResult[0]?.total || 0,
      averagePlatformRating: ratingResult[0]
        ? Math.round(ratingResult[0].avg * 10) / 10
        : 0,
    };
  }
}
