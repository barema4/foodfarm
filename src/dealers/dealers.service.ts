import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  DealerApplication,
  DealerApplicationDocument,
} from './schemas/dealer-application.schema';
import {
  DealerProfile,
  DealerProfileDocument,
} from './schemas/dealer-profile.schema';
import {
  DealerPayment,
  DealerPaymentDocument,
} from './schemas/dealer-payment.schema';
import { Order, OrderDocument } from '../orders/schemas/order.schema';
import { UsersService } from '../users/users.service';
import { EmailService } from '../email/email.service';
import {
  ApplicationStatus,
  DealerStatus,
  DealerTier,
  CreditTerms,
  DealerPaymentStatus,
  DealerPaymentType,
  Role,
  OrderStatus,
} from '../common/enums';
import {
  CreateApplicationDto,
  ApproveApplicationDto,
  RejectApplicationDto,
  RequestAdditionalInfoDto,
  UpdateApplicationDto,
  UpdateCreditLimitDto,
  UpdateCreditTermsDto,
  UpdateDealerTierDto,
  SuspendDealerDto,
  ReactivateDealerDto,
  RecordPaymentDto,
  ApplicationFilterDto,
  DealerFilterDto,
  PaymentFilterDto,
  StatementFilterDto,
} from './dto';

export interface CreditValidation {
  isValid: boolean;
  availableCredit: number;
  requestedAmount: number;
  creditTerms: CreditTerms;
  dealerProfile?: DealerProfileDocument;
}

export interface StatementEntry {
  date: Date;
  type: 'ORDER' | 'PAYMENT' | 'ADJUSTMENT';
  reference: string;
  description: string;
  debit?: number;
  credit?: number;
  balance: number;
}

@Injectable()
export class DealersService {
  private readonly logger = new Logger(DealersService.name);

  constructor(
    @InjectModel(DealerApplication.name)
    private applicationModel: Model<DealerApplicationDocument>,
    @InjectModel(DealerProfile.name)
    private profileModel: Model<DealerProfileDocument>,
    @InjectModel(DealerPayment.name)
    private paymentModel: Model<DealerPaymentDocument>,
    @InjectModel(Order.name)
    private orderModel: Model<OrderDocument>,
    private usersService: UsersService,
    private emailService: EmailService,
  ) {}

  // ============ APPLICATION METHODS ============

  async createApplication(
    userId: string,
    dto: CreateApplicationDto,
  ): Promise<DealerApplicationDocument> {
    // Check if user already has a pending/approved application
    const existing = await this.applicationModel.findOne({
      user: new Types.ObjectId(userId),
      status: {
        $in: [
          ApplicationStatus.PENDING,
          ApplicationStatus.UNDER_REVIEW,
          ApplicationStatus.APPROVED,
          ApplicationStatus.ADDITIONAL_INFO_REQUIRED,
        ],
      },
    });

    if (existing) {
      throw new ConflictException(
        'You already have an active dealer application',
      );
    }

    // Check if user is already a dealer
    const existingProfile = await this.profileModel.findOne({
      user: new Types.ObjectId(userId),
      status: { $ne: DealerStatus.TERMINATED },
    });

    if (existingProfile) {
      throw new ConflictException('You are already a registered dealer');
    }

    const applicationNumber = await this.generateApplicationNumber();

    const application = new this.applicationModel({
      ...dto,
      applicationNumber,
      user: new Types.ObjectId(userId),
      status: ApplicationStatus.PENDING,
      statusHistory: [
        {
          status: ApplicationStatus.PENDING,
          notes: 'Application submitted',
          changedAt: new Date(),
        },
      ],
    });

    await application.save();
    this.logger.log(
      `Dealer application ${applicationNumber} created by user ${userId}`,
    );

    return application;
  }

  async getMyApplication(
    userId: string,
  ): Promise<DealerApplicationDocument | null> {
    return this.applicationModel
      .findOne({ user: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .exec();
  }

  async updateMyApplication(
    userId: string,
    dto: UpdateApplicationDto,
  ): Promise<DealerApplicationDocument> {
    const application = await this.applicationModel.findOne({
      user: new Types.ObjectId(userId),
      status: ApplicationStatus.ADDITIONAL_INFO_REQUIRED,
    });

    if (!application) {
      throw new NotFoundException(
        'No application requiring additional information found',
      );
    }

    // Update application fields
    if (dto.additionalInfoResponse) {
      application.additionalInfoResponse = dto.additionalInfoResponse;
    }
    if (dto.businessName) application.businessName = dto.businessName;
    if (dto.businessAddress) application.businessAddress = dto.businessAddress;
    if (dto.businessPhone) application.businessPhone = dto.businessPhone;

    // Update documents
    if (dto.registrationCertificateUrl && application.documents) {
      application.documents.registrationCertificateUrl =
        dto.registrationCertificateUrl;
    }
    if (dto.taxCertificateUrl && application.documents) {
      application.documents.taxCertificateUrl = dto.taxCertificateUrl;
    }
    if (dto.businessLicenseUrl && application.documents) {
      application.documents.businessLicenseUrl = dto.businessLicenseUrl;
    }
    if (dto.additionalDocumentUrl && application.documents) {
      application.documents.additionalDocumentUrl = dto.additionalDocumentUrl;
    }

    // Change status back to pending for review
    application.status = ApplicationStatus.PENDING;
    application.statusHistory.push({
      status: ApplicationStatus.PENDING,
      notes: 'Additional information provided',
      changedAt: new Date(),
    });

    await application.save();
    return application;
  }

  async findAllApplications(
    filter: ApplicationFilterDto,
  ): Promise<{ applications: DealerApplicationDocument[]; total: number }> {
    const query: Record<string, unknown> = {};

    if (filter.status) {
      query.status = filter.status;
    }

    if (filter.search) {
      query.$or = [
        { businessName: { $regex: filter.search, $options: 'i' } },
        { applicationNumber: { $regex: filter.search, $options: 'i' } },
      ];
    }

    const page = filter.page || 1;
    const limit = filter.limit || 20;
    const skip = (page - 1) * limit;
    const sortField = filter.sortBy || 'createdAt';
    const sortOrder = filter.sortOrder === 'asc' ? 1 : -1;

    const [applications, total] = await Promise.all([
      this.applicationModel
        .find(query)
        .populate('user', 'firstName lastName email phone')
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.applicationModel.countDocuments(query),
    ]);

    return { applications, total };
  }

  async findApplicationById(id: string): Promise<DealerApplicationDocument> {
    const application = await this.applicationModel
      .findById(id)
      .populate('user', 'firstName lastName email phone')
      .populate('reviewedBy', 'firstName lastName email')
      .exec();

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    return application;
  }

  async approveApplication(
    applicationId: string,
    adminId: string,
    dto: ApproveApplicationDto,
  ): Promise<DealerProfileDocument> {
    const application = await this.applicationModel.findById(applicationId);

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.status === ApplicationStatus.APPROVED) {
      throw new BadRequestException('Application already approved');
    }

    if (application.status === ApplicationStatus.REJECTED) {
      throw new BadRequestException('Cannot approve a rejected application');
    }

    // Update application status
    application.status = ApplicationStatus.APPROVED;
    application.reviewedBy = new Types.ObjectId(adminId);
    application.reviewedAt = new Date();
    application.adminNotes = dto.notes;
    application.statusHistory.push({
      status: ApplicationStatus.APPROVED,
      notes: dto.notes,
      changedBy: new Types.ObjectId(adminId),
      changedAt: new Date(),
    });

    await application.save();

    // Create dealer profile
    const dealerCode = await this.generateDealerCode();
    const profile = new this.profileModel({
      dealerCode,
      user: application.user,
      application: application._id,
      tier: dto.tier || DealerTier.BRONZE,
      status: DealerStatus.ACTIVE,
      discountPercentage: dto.discountPercentage || 0,
      creditAccount: {
        creditLimit: dto.creditLimit,
        availableCredit: dto.creditLimit,
        outstandingBalance: 0,
        overdueAmount: 0,
        terms: dto.creditTerms,
      },
      creditLimitHistory: [
        {
          previousLimit: 0,
          newLimit: dto.creditLimit,
          reason: 'Initial credit limit on approval',
          changedBy: new Types.ObjectId(adminId),
          changedAt: new Date(),
        },
      ],
    });

    await profile.save();

    // Update user role to DEALER
    await this.usersService.updateRole(
      application.user.toString(),
      Role.DEALER,
    );

    // Update user business details
    await this.usersService.updateBusinessDetails(application.user.toString(), {
      businessName: application.businessName,
      businessType: application.businessType,
      registrationNumber: application.registrationNumber,
      taxId: application.taxId || '',
    });

    this.logger.log(
      `Dealer application ${application.applicationNumber} approved. Dealer code: ${dealerCode}`,
    );

    // Send approval email
    const user = await this.usersService.findById(application.user.toString());
    if (user && user.email) {
      await this.emailService.sendMail({
        to: user.email,
        subject: 'Your Dealer Application Has Been Approved - GoodFarm',
        html: `
          <h2>Congratulations!</h2>
          <p>Your dealer application has been approved.</p>
          <p><strong>Dealer Code:</strong> ${dealerCode}</p>
          <p><strong>Credit Limit:</strong> UGX ${dto.creditLimit.toLocaleString()}</p>
          <p><strong>Credit Terms:</strong> ${dto.creditTerms}</p>
          <p>You can now access dealer pricing and place credit orders.</p>
        `,
      });
    }

    return profile;
  }

  async rejectApplication(
    applicationId: string,
    adminId: string,
    dto: RejectApplicationDto,
  ): Promise<DealerApplicationDocument> {
    const application = await this.applicationModel.findById(applicationId);

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (application.status === ApplicationStatus.APPROVED) {
      throw new BadRequestException('Cannot reject an approved application');
    }

    application.status = ApplicationStatus.REJECTED;
    application.rejectionReason = dto.reason;
    application.reviewedBy = new Types.ObjectId(adminId);
    application.reviewedAt = new Date();
    application.adminNotes = dto.notes;
    application.statusHistory.push({
      status: ApplicationStatus.REJECTED,
      notes: dto.reason,
      changedBy: new Types.ObjectId(adminId),
      changedAt: new Date(),
    });

    await application.save();

    // Send rejection email
    const user = await this.usersService.findById(application.user.toString());
    if (user && user.email) {
      await this.emailService.sendMail({
        to: user.email,
        subject: 'Update on Your Dealer Application - GoodFarm',
        html: `
          <h2>Application Update</h2>
          <p>We regret to inform you that your dealer application has not been approved at this time.</p>
          <p><strong>Reason:</strong> ${dto.reason}</p>
          <p>If you have any questions, please contact our support team.</p>
        `,
      });
    }

    return application;
  }

  async requestAdditionalInfo(
    applicationId: string,
    adminId: string,
    dto: RequestAdditionalInfoDto,
  ): Promise<DealerApplicationDocument> {
    const application = await this.applicationModel.findById(applicationId);

    if (!application) {
      throw new NotFoundException('Application not found');
    }

    if (
      application.status === ApplicationStatus.APPROVED ||
      application.status === ApplicationStatus.REJECTED
    ) {
      throw new BadRequestException(
        'Cannot request info for a processed application',
      );
    }

    application.status = ApplicationStatus.ADDITIONAL_INFO_REQUIRED;
    application.additionalInfoRequested = dto.request;
    application.adminNotes = dto.notes;
    application.statusHistory.push({
      status: ApplicationStatus.ADDITIONAL_INFO_REQUIRED,
      notes: dto.request,
      changedBy: new Types.ObjectId(adminId),
      changedAt: new Date(),
    });

    await application.save();

    // Send email requesting additional info
    const user = await this.usersService.findById(application.user.toString());
    if (user && user.email) {
      await this.emailService.sendMail({
        to: user.email,
        subject:
          'Additional Information Required - GoodFarm Dealer Application',
        html: `
          <h2>Additional Information Needed</h2>
          <p>We need some additional information to process your dealer application.</p>
          <p><strong>Required:</strong> ${dto.request}</p>
          <p>Please log in to your account and update your application with the requested information.</p>
        `,
      });
    }

    return application;
  }

  // ============ PROFILE METHODS ============

  async getMyProfile(userId: string): Promise<DealerProfileDocument | null> {
    return this.profileModel
      .findOne({
        user: new Types.ObjectId(userId),
        status: { $ne: DealerStatus.TERMINATED },
      })
      .populate('user', 'firstName lastName email phone')
      .exec();
  }

  async findAllDealers(
    filter: DealerFilterDto,
  ): Promise<{ dealers: DealerProfileDocument[]; total: number }> {
    const query: Record<string, unknown> = {};

    if (filter.status) {
      query.status = filter.status;
    }

    if (filter.tier) {
      query.tier = filter.tier;
    }

    if (filter.hasOverdue) {
      query['creditAccount.overdueAmount'] = { $gt: 0 };
    }

    if (filter.search) {
      query.$or = [{ dealerCode: { $regex: filter.search, $options: 'i' } }];
    }

    const page = filter.page || 1;
    const limit = filter.limit || 20;
    const skip = (page - 1) * limit;
    const sortField = filter.sortBy || 'createdAt';
    const sortOrder = filter.sortOrder === 'asc' ? 1 : -1;

    const [dealers, total] = await Promise.all([
      this.profileModel
        .find(query)
        .populate('user', 'firstName lastName email phone businessDetails')
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.profileModel.countDocuments(query),
    ]);

    return { dealers, total };
  }

  async findDealerById(id: string): Promise<DealerProfileDocument> {
    const dealer = await this.profileModel
      .findById(id)
      .populate('user', 'firstName lastName email phone businessDetails')
      .populate('application')
      .exec();

    if (!dealer) {
      throw new NotFoundException('Dealer not found');
    }

    return dealer;
  }

  async findDealerByUserId(
    userId: string,
  ): Promise<DealerProfileDocument | null> {
    return this.profileModel
      .findOne({
        user: new Types.ObjectId(userId),
        status: { $ne: DealerStatus.TERMINATED },
      })
      .exec();
  }

  async updateCreditLimit(
    dealerId: string,
    adminId: string,
    dto: UpdateCreditLimitDto,
  ): Promise<DealerProfileDocument> {
    const dealer = await this.profileModel.findById(dealerId);

    if (!dealer) {
      throw new NotFoundException('Dealer not found');
    }

    const previousLimit = dealer.creditAccount.creditLimit;
    const difference = dto.creditLimit - previousLimit;

    dealer.creditAccount.creditLimit = dto.creditLimit;
    dealer.creditAccount.availableCredit += difference;

    // Ensure available credit doesn't go negative
    if (dealer.creditAccount.availableCredit < 0) {
      dealer.creditAccount.availableCredit = 0;
    }

    dealer.creditLimitHistory.push({
      previousLimit,
      newLimit: dto.creditLimit,
      reason: dto.reason,
      changedBy: new Types.ObjectId(adminId),
      changedAt: new Date(),
    });

    await dealer.save();

    this.logger.log(
      `Credit limit updated for dealer ${dealer.dealerCode}: ${previousLimit} -> ${dto.creditLimit}`,
    );

    return dealer;
  }

  async updateCreditTerms(
    dealerId: string,
    adminId: string,
    dto: UpdateCreditTermsDto,
  ): Promise<DealerProfileDocument> {
    const dealer = await this.profileModel.findById(dealerId);

    if (!dealer) {
      throw new NotFoundException('Dealer not found');
    }

    dealer.creditAccount.terms = dto.creditTerms;
    await dealer.save();

    this.logger.log(
      `Credit terms updated for dealer ${dealer.dealerCode}: ${dto.creditTerms}`,
    );

    return dealer;
  }

  async updateDealerTier(
    dealerId: string,
    adminId: string,
    dto: UpdateDealerTierDto,
  ): Promise<DealerProfileDocument> {
    const dealer = await this.profileModel.findById(dealerId);

    if (!dealer) {
      throw new NotFoundException('Dealer not found');
    }

    const previousTier = dealer.tier;

    dealer.tierHistory.push({
      previousTier,
      newTier: dto.tier,
      reason: dto.reason,
      changedBy: new Types.ObjectId(adminId),
      changedAt: new Date(),
    });

    dealer.tier = dto.tier;
    await dealer.save();

    this.logger.log(
      `Tier updated for dealer ${dealer.dealerCode}: ${previousTier} -> ${dto.tier}`,
    );

    return dealer;
  }

  async suspendDealer(
    dealerId: string,
    adminId: string,
    dto: SuspendDealerDto,
  ): Promise<DealerProfileDocument> {
    const dealer = await this.profileModel.findById(dealerId);

    if (!dealer) {
      throw new NotFoundException('Dealer not found');
    }

    if (dealer.status === DealerStatus.SUSPENDED) {
      throw new BadRequestException('Dealer is already suspended');
    }

    dealer.status = DealerStatus.SUSPENDED;
    dealer.suspensionReason = dto.reason;
    dealer.suspendedAt = new Date();
    dealer.suspendedBy = new Types.ObjectId(adminId);

    await dealer.save();

    this.logger.log(`Dealer ${dealer.dealerCode} suspended: ${dto.reason}`);

    // Send suspension notification
    const user = await this.usersService.findById(dealer.user.toString());
    if (user && user.email) {
      await this.emailService.sendMail({
        to: user.email,
        subject: 'Your Dealer Account Has Been Suspended - GoodFarm',
        html: `
          <h2>Account Suspended</h2>
          <p>Your dealer account has been suspended.</p>
          <p><strong>Reason:</strong> ${dto.reason}</p>
          <p>Please contact our support team for more information.</p>
        `,
      });
    }

    return dealer;
  }

  async reactivateDealer(
    dealerId: string,
    adminId: string,
    dto: ReactivateDealerDto,
  ): Promise<DealerProfileDocument> {
    const dealer = await this.profileModel.findById(dealerId);

    if (!dealer) {
      throw new NotFoundException('Dealer not found');
    }

    if (dealer.status !== DealerStatus.SUSPENDED) {
      throw new BadRequestException('Dealer is not suspended');
    }

    dealer.status = DealerStatus.ACTIVE;
    dealer.suspensionReason = undefined;
    dealer.suspendedAt = undefined;
    dealer.suspendedBy = undefined;
    dealer.notes = dto.notes;

    await dealer.save();

    this.logger.log(`Dealer ${dealer.dealerCode} reactivated`);

    // Send reactivation notification
    const user = await this.usersService.findById(dealer.user.toString());
    if (user && user.email) {
      await this.emailService.sendMail({
        to: user.email,
        subject: 'Your Dealer Account Has Been Reactivated - GoodFarm',
        html: `
          <h2>Account Reactivated</h2>
          <p>Your dealer account has been reactivated and you can now place orders again.</p>
        `,
      });
    }

    return dealer;
  }

  // ============ CREDIT METHODS ============

  async validateCreditForOrder(
    userId: string,
    amount: number,
  ): Promise<CreditValidation> {
    const dealer = await this.profileModel.findOne({
      user: new Types.ObjectId(userId),
      status: DealerStatus.ACTIVE,
    });

    if (!dealer) {
      return {
        isValid: false,
        availableCredit: 0,
        requestedAmount: amount,
        creditTerms: CreditTerms.COD,
      };
    }

    const isValid = dealer.creditAccount.availableCredit >= amount;

    return {
      isValid,
      availableCredit: dealer.creditAccount.availableCredit,
      requestedAmount: amount,
      creditTerms: dealer.creditAccount.terms,
      dealerProfile: dealer,
    };
  }

  async useCreditForOrder(
    userId: string,
    orderId: string,
    amount: number,
  ): Promise<void> {
    const dealer = await this.profileModel.findOne({
      user: new Types.ObjectId(userId),
    });

    if (!dealer) {
      throw new NotFoundException('Dealer profile not found');
    }

    if (dealer.creditAccount.availableCredit < amount) {
      throw new BadRequestException('Insufficient credit available');
    }

    dealer.creditAccount.availableCredit -= amount;
    dealer.creditAccount.outstandingBalance += amount;
    dealer.totalCreditOrders += 1;
    dealer.totalCreditAmount += amount;
    dealer.lastOrderDate = new Date();

    await dealer.save();

    this.logger.log(
      `Credit used for order ${orderId}: ${amount} UGX. Available credit: ${dealer.creditAccount.availableCredit}`,
    );
  }

  async releaseCreditForOrder(userId: string, amount: number): Promise<void> {
    const dealer = await this.profileModel.findOne({
      user: new Types.ObjectId(userId),
    });

    if (!dealer) {
      throw new NotFoundException('Dealer profile not found');
    }

    dealer.creditAccount.availableCredit += amount;
    dealer.creditAccount.outstandingBalance -= amount;

    // Ensure values don't go negative
    if (dealer.creditAccount.outstandingBalance < 0) {
      dealer.creditAccount.outstandingBalance = 0;
    }

    await dealer.save();

    this.logger.log(
      `Credit released: ${amount} UGX. Available credit: ${dealer.creditAccount.availableCredit}`,
    );
  }

  calculateDueDate(terms: CreditTerms): Date {
    const dueDate = new Date();

    switch (terms) {
      case CreditTerms.NET_15:
        dueDate.setDate(dueDate.getDate() + 15);
        break;
      case CreditTerms.NET_30:
        dueDate.setDate(dueDate.getDate() + 30);
        break;
      case CreditTerms.NET_45:
        dueDate.setDate(dueDate.getDate() + 45);
        break;
      case CreditTerms.NET_60:
        dueDate.setDate(dueDate.getDate() + 60);
        break;
      case CreditTerms.COD:
      default:
        // Due immediately
        break;
    }

    return dueDate;
  }

  // ============ PAYMENT METHODS ============

  async recordPayment(
    dealerId: string,
    adminId: string,
    dto: RecordPaymentDto,
  ): Promise<DealerPaymentDocument> {
    const dealer = await this.profileModel.findById(dealerId);

    if (!dealer) {
      throw new NotFoundException('Dealer not found');
    }

    const paymentNumber = await this.generatePaymentNumber();
    const balanceBefore = dealer.creditAccount.outstandingBalance;

    const payment = new this.paymentModel({
      paymentNumber,
      dealerProfile: dealer._id,
      dealer: dealer.user,
      amount: dto.amount,
      paymentMethod: dto.paymentMethod,
      type: dto.type || DealerPaymentType.CREDIT_PAYMENT,
      status: DealerPaymentStatus.CONFIRMED,
      transactionReference: dto.transactionReference,
      notes: dto.notes,
      proofUrl: dto.proofUrl,
      balanceBefore,
      balanceAfter: Math.max(0, balanceBefore - dto.amount),
      processedBy: new Types.ObjectId(adminId),
      processedAt: new Date(),
    });

    // Allocate payment to orders
    if (dto.allocations && dto.allocations.length > 0) {
      // Manual allocation
      for (const allocation of dto.allocations) {
        const order = await this.orderModel.findById(allocation.orderId);
        if (order) {
          payment.allocations.push({
            order: new Types.ObjectId(allocation.orderId),
            orderNumber: order.orderNumber,
            allocatedAmount: allocation.amount,
            dueDate: order.creditDueDate,
            allocatedAt: new Date(),
          });
        }
      }
    } else {
      // FIFO allocation - allocate to oldest unpaid orders first
      const unpaidOrders = await this.orderModel
        .find({
          user: dealer.user,
          isCredit: true,
          status: { $ne: OrderStatus.CANCELLED },
          creditPaymentStatus: { $ne: 'PAID' },
        })
        .sort({ createdAt: 1 })
        .exec();

      let remainingAmount = dto.amount;

      for (const order of unpaidOrders) {
        if (remainingAmount <= 0) break;

        const orderBalance = order.totalAmount - (order.amountPaid || 0);
        const allocationAmount = Math.min(remainingAmount, orderBalance);

        payment.allocations.push({
          order: order._id,
          orderNumber: order.orderNumber,
          allocatedAmount: allocationAmount,
          dueDate: order.creditDueDate,
          allocatedAt: new Date(),
        });

        // Update order credit payment status
        order.amountPaid = (order.amountPaid || 0) + allocationAmount;
        if (order.amountPaid >= order.totalAmount) {
          order.creditPaymentStatus = 'PAID';
        } else {
          order.creditPaymentStatus = 'PARTIAL';
        }
        await order.save();

        remainingAmount -= allocationAmount;
      }
    }

    await payment.save();

    // Update dealer credit account
    dealer.creditAccount.outstandingBalance = Math.max(
      0,
      dealer.creditAccount.outstandingBalance - dto.amount,
    );
    dealer.creditAccount.availableCredit = Math.min(
      dealer.creditAccount.creditLimit,
      dealer.creditAccount.availableCredit + dto.amount,
    );
    dealer.lastPaymentDate = new Date();

    // Update overdue amount
    await this.updateOverdueAmount(dealer);

    await dealer.save();

    this.logger.log(
      `Payment ${paymentNumber} recorded for dealer ${dealer.dealerCode}: ${dto.amount} UGX`,
    );

    return payment;
  }

  async findPaymentsByDealer(
    dealerId: string,
    filter: PaymentFilterDto,
  ): Promise<{ payments: DealerPaymentDocument[]; total: number }> {
    const query: Record<string, unknown> = {
      dealerProfile: new Types.ObjectId(dealerId),
    };

    if (filter.status) {
      query.status = filter.status;
    }

    if (filter.startDate || filter.endDate) {
      query.createdAt = {};
      if (filter.startDate) {
        (query.createdAt as Record<string, Date>).$gte = filter.startDate;
      }
      if (filter.endDate) {
        (query.createdAt as Record<string, Date>).$lte = filter.endDate;
      }
    }

    const page = filter.page || 1;
    const limit = filter.limit || 20;
    const skip = (page - 1) * limit;

    const [payments, total] = await Promise.all([
      this.paymentModel
        .find(query)
        .populate('processedBy', 'firstName lastName')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.paymentModel.countDocuments(query),
    ]);

    return { payments, total };
  }

  async getMyPayments(
    userId: string,
    filter: PaymentFilterDto,
  ): Promise<{ payments: DealerPaymentDocument[]; total: number }> {
    const dealer = await this.findDealerByUserId(userId);

    if (!dealer) {
      return { payments: [], total: 0 };
    }

    return this.findPaymentsByDealer(dealer._id.toString(), filter);
  }

  // ============ STATEMENT METHODS ============

  async getDealerStatement(
    dealerId: string,
    filter: StatementFilterDto,
  ): Promise<{
    dealer: DealerProfileDocument;
    entries: StatementEntry[];
    openingBalance: number;
    closingBalance: number;
  }> {
    const dealer = await this.profileModel
      .findById(dealerId)
      .populate('user', 'firstName lastName email businessDetails')
      .exec();

    if (!dealer) {
      throw new NotFoundException('Dealer not found');
    }

    const dateFilter: Record<string, Date> = {};
    if (filter.startDate) {
      dateFilter.$gte = filter.startDate;
    }
    if (filter.endDate) {
      dateFilter.$lte = filter.endDate;
    }

    // Get credit orders
    const orderQuery: Record<string, unknown> = {
      user: dealer.user,
      isCredit: true,
    };
    if (Object.keys(dateFilter).length > 0) {
      orderQuery.createdAt = dateFilter;
    }

    const orders = await this.orderModel
      .find(orderQuery)
      .sort({ createdAt: 1 })
      .exec();

    // Get payments
    const paymentQuery: Record<string, unknown> = {
      dealerProfile: dealer._id,
      status: DealerPaymentStatus.CONFIRMED,
    };
    if (Object.keys(dateFilter).length > 0) {
      paymentQuery.createdAt = dateFilter;
    }

    const payments = await this.paymentModel
      .find(paymentQuery)
      .sort({ createdAt: 1 })
      .exec();

    // Build statement entries
    const entries: StatementEntry[] = [];
    let balance = 0;

    // Combine and sort by date
    const allItems = [
      ...orders.map((o) => ({
        type: 'ORDER' as const,
        date: (o as any).createdAt as Date,
        data: o,
      })),
      ...payments.map((p) => ({
        type: 'PAYMENT' as const,
        date: (p as any).createdAt as Date,
        data: p,
      })),
    ].sort((a, b) => a.date.getTime() - b.date.getTime());

    const openingBalance = 0;

    for (const item of allItems) {
      if (item.type === 'ORDER') {
        const order = item.data as OrderDocument;
        balance += order.totalAmount;
        entries.push({
          date: (order as any).createdAt as Date,
          type: 'ORDER',
          reference: order.orderNumber,
          description: `Credit Order`,
          debit: order.totalAmount,
          balance,
        });
      } else {
        const payment = item.data as DealerPaymentDocument;
        balance -= payment.amount;
        entries.push({
          date: (payment as any).createdAt as Date,
          type: 'PAYMENT',
          reference: payment.paymentNumber,
          description: `Payment - ${payment.paymentMethod}`,
          credit: payment.amount,
          balance,
        });
      }
    }

    return {
      dealer,
      entries,
      openingBalance,
      closingBalance: balance,
    };
  }

  async getMyStatement(
    userId: string,
    filter: StatementFilterDto,
  ): Promise<{
    dealer: DealerProfileDocument;
    entries: StatementEntry[];
    openingBalance: number;
    closingBalance: number;
  } | null> {
    const dealer = await this.findDealerByUserId(userId);

    if (!dealer) {
      return null;
    }

    return this.getDealerStatement(dealer._id.toString(), filter);
  }

  // ============ STATS METHODS ============

  async getOverdueDealers(): Promise<DealerProfileDocument[]> {
    return this.profileModel
      .find({
        'creditAccount.overdueAmount': { $gt: 0 },
        status: { $ne: DealerStatus.TERMINATED },
      })
      .populate('user', 'firstName lastName email phone businessDetails')
      .sort({ 'creditAccount.overdueAmount': -1 })
      .exec();
  }

  async getDealerStats(): Promise<{
    totalDealers: number;
    activeDealers: number;
    suspendedDealers: number;
    pendingApplications: number;
    totalOutstanding: number;
    totalOverdue: number;
    tierBreakdown: Record<DealerTier, number>;
  }> {
    const [
      totalDealers,
      activeDealers,
      suspendedDealers,
      pendingApplications,
      aggregateResult,
      tierCounts,
    ] = await Promise.all([
      this.profileModel.countDocuments({
        status: { $ne: DealerStatus.TERMINATED },
      }),
      this.profileModel.countDocuments({ status: DealerStatus.ACTIVE }),
      this.profileModel.countDocuments({ status: DealerStatus.SUSPENDED }),
      this.applicationModel.countDocuments({
        status: {
          $in: [ApplicationStatus.PENDING, ApplicationStatus.UNDER_REVIEW],
        },
      }),
      this.profileModel.aggregate([
        { $match: { status: { $ne: DealerStatus.TERMINATED } } },
        {
          $group: {
            _id: null,
            totalOutstanding: { $sum: '$creditAccount.outstandingBalance' },
            totalOverdue: { $sum: '$creditAccount.overdueAmount' },
          },
        },
      ]),
      this.profileModel.aggregate([
        { $match: { status: { $ne: DealerStatus.TERMINATED } } },
        { $group: { _id: '$tier', count: { $sum: 1 } } },
      ]),
    ]);

    const tierBreakdown = {
      [DealerTier.BRONZE]: 0,
      [DealerTier.SILVER]: 0,
      [DealerTier.GOLD]: 0,
      [DealerTier.PLATINUM]: 0,
    };

    for (const tc of tierCounts) {
      tierBreakdown[tc._id as DealerTier] = tc.count;
    }

    return {
      totalDealers,
      activeDealers,
      suspendedDealers,
      pendingApplications,
      totalOutstanding: aggregateResult[0]?.totalOutstanding || 0,
      totalOverdue: aggregateResult[0]?.totalOverdue || 0,
      tierBreakdown,
    };
  }

  // ============ HELPER METHODS ============

  private async generateApplicationNumber(): Promise<string> {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const prefix = `DA${year}${month}`;

    const lastApplication = await this.applicationModel
      .findOne({ applicationNumber: { $regex: `^${prefix}` } })
      .sort({ applicationNumber: -1 });

    let sequence = 1;
    if (lastApplication) {
      const lastSequence = parseInt(
        lastApplication.applicationNumber.slice(-4),
        10,
      );
      sequence = lastSequence + 1;
    }

    return `${prefix}${sequence.toString().padStart(4, '0')}`;
  }

  private async generateDealerCode(): Promise<string> {
    const prefix = 'DLR-';

    const lastDealer = await this.profileModel
      .findOne({ dealerCode: { $regex: `^${prefix}` } })
      .sort({ dealerCode: -1 });

    let sequence = 1;
    if (lastDealer) {
      const lastSequence = parseInt(lastDealer.dealerCode.slice(4), 10);
      sequence = lastSequence + 1;
    }

    return `${prefix}${sequence.toString().padStart(6, '0')}`;
  }

  private async generatePaymentNumber(): Promise<string> {
    const date = new Date();
    const dateStr = date.toISOString().slice(2, 10).replace(/-/g, '');
    const prefix = `PAY-${dateStr}-`;

    const lastPayment = await this.paymentModel
      .findOne({ paymentNumber: { $regex: `^${prefix}` } })
      .sort({ paymentNumber: -1 });

    let sequence = 1;
    if (lastPayment) {
      const lastSequence = parseInt(lastPayment.paymentNumber.slice(-4), 10);
      sequence = lastSequence + 1;
    }

    return `${prefix}${sequence.toString().padStart(4, '0')}`;
  }

  private async updateOverdueAmount(
    dealer: DealerProfileDocument,
  ): Promise<void> {
    const now = new Date();

    const overdueOrders = await this.orderModel.find({
      user: dealer.user,
      isCredit: true,
      creditDueDate: { $lt: now },
      creditPaymentStatus: { $ne: 'PAID' },
      status: { $ne: OrderStatus.CANCELLED },
    });

    let overdueAmount = 0;
    for (const order of overdueOrders) {
      overdueAmount += order.totalAmount - (order.amountPaid || 0);
    }

    dealer.creditAccount.overdueAmount = overdueAmount;
  }
}
