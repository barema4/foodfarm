import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import PDFDocument from 'pdfkit';
import { OrderDocument } from '../orders/schemas/order.schema';
import { PaymentStatus } from '../common/enums';

@Injectable()
export class InvoiceService {
  private readonly logger = new Logger(InvoiceService.name);

  constructor(private configService: ConfigService) {}

  /**
   * Generate invoice PDF for an order
   * @param order - The order document
   * @returns PDF document stream
   */
  generateInvoice(order: OrderDocument): PDFKit.PDFDocument {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });

    // Generate PDF content
    this.generateHeader(doc);
    this.generateCustomerInformation(doc, order);
    this.generateInvoiceTable(doc, order);
    this.generateFooter(doc);

    // Finalize the PDF
    doc.end();

    return doc;
  }

  /**
   * Generate invoice PDF as buffer for email attachment
   * @param order - The order document
   * @returns Promise<Buffer> PDF as buffer
   */
  async generateInvoiceBuffer(order: OrderDocument): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 50 });
      const chunks: Buffer[] = [];

      // Collect PDF chunks
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Generate PDF content
      this.generateHeader(doc);
      this.generateCustomerInformation(doc, order);
      this.generateInvoiceTable(doc, order);
      this.generateFooter(doc);

      // Finalize the PDF
      doc.end();
    });
  }

  /**
   * Generate invoice header with company details
   */
  private generateHeader(doc: PDFKit.PDFDocument) {
    const companyName =
      this.configService.get<string>('COMPANY_NAME') || 'GoodFarm Africa';
    const companyAddress =
      this.configService.get<string>('COMPANY_ADDRESS') || 'Kampala, Uganda';
    const companyPhone =
      this.configService.get<string>('COMPANY_PHONE') || '+256 700 000 000';
    const companyEmail =
      this.configService.get<string>('COMPANY_EMAIL') || 'info@goodfarm.africa';
    const companyTaxId =
      this.configService.get<string>('COMPANY_TAX_ID') || 'N/A';

    // Company name - large and bold
    doc
      .fillColor('#2e7d32')
      .fontSize(24)
      .font('Helvetica-Bold')
      .text(companyName, 50, 50);

    // Company details - smaller
    doc
      .fillColor('#666666')
      .fontSize(10)
      .font('Helvetica')
      .text(companyAddress, 50, 80)
      .text(`Phone: ${companyPhone}`, 50, 95)
      .text(`Email: ${companyEmail}`, 50, 110)
      .text(`Tax ID: ${companyTaxId}`, 50, 125);

    // INVOICE title on the right
    doc
      .fillColor('#2e7d32')
      .fontSize(20)
      .font('Helvetica-Bold')
      .text('INVOICE', 400, 50, { align: 'right' });

    // Horizontal line
    doc
      .strokeColor('#2e7d32')
      .lineWidth(2)
      .moveTo(50, 150)
      .lineTo(550, 150)
      .stroke();
  }

  /**
   * Generate customer and order information
   */
  private generateCustomerInformation(
    doc: PDFKit.PDFDocument,
    order: OrderDocument,
  ) {
    const customerInformationTop = 170;

    // Invoice details on the left
    doc
      .fillColor('#444444')
      .fontSize(12)
      .font('Helvetica-Bold')
      .text('Invoice Details', 50, customerInformationTop);

    doc
      .fontSize(10)
      .font('Helvetica')
      .text(
        `Invoice Number: ${order.orderNumber}`,
        50,
        customerInformationTop + 20,
      )
      .text(
        `Invoice Date: ${this.formatDate((order as unknown as { createdAt: Date }).createdAt)}`,
        50,
        customerInformationTop + 35,
      )
      .text(
        `Order Status: ${this.capitalizeFirst(order.status)}`,
        50,
        customerInformationTop + 50,
      )
      .text(
        `Payment Status: ${this.capitalizeFirst(order.payment.status)}`,
        50,
        customerInformationTop + 65,
      );

    // Customer details on the right
    doc
      .fontSize(12)
      .font('Helvetica-Bold')
      .text('Bill To', 300, customerInformationTop);

    const address = order.deliveryAddress;
    doc
      .fontSize(10)
      .font('Helvetica')
      .text(address.contactName || 'Customer', 300, customerInformationTop + 20)
      .text(address.addressLine1, 300, customerInformationTop + 35);

    if (address.addressLine2) {
      doc.text(address.addressLine2, 300, customerInformationTop + 50);
    }

    doc.text(
      `${address.city}, ${address.district}`,
      300,
      customerInformationTop + (address.addressLine2 ? 65 : 50),
    );

    if (address.contactPhone) {
      doc.text(
        `Phone: ${address.contactPhone}`,
        300,
        customerInformationTop + (address.addressLine2 ? 80 : 65),
      );
    }
  }

  /**
   * Generate invoice table with order items
   */
  private generateInvoiceTable(doc: PDFKit.PDFDocument, order: OrderDocument) {
    const invoiceTableTop = 300;
    const itemCodeX = 50;
    const descriptionX = 150;
    const quantityX = 350;
    const priceX = 420;
    const amountX = 490;

    // Table header
    doc
      .fillColor('#2e7d32')
      .fontSize(10)
      .font('Helvetica-Bold')
      .text('Item', itemCodeX, invoiceTableTop)
      .text('Description', descriptionX, invoiceTableTop)
      .text('Qty', quantityX, invoiceTableTop)
      .text('Price', priceX, invoiceTableTop)
      .text('Amount', amountX, invoiceTableTop);

    // Header underline
    doc
      .strokeColor('#2e7d32')
      .lineWidth(1)
      .moveTo(50, invoiceTableTop + 15)
      .lineTo(550, invoiceTableTop + 15)
      .stroke();

    // Table rows
    let position = invoiceTableTop + 30;
    doc.fillColor('#444444').font('Helvetica');

    order.items.forEach((item, index) => {
      doc
        .fontSize(9)
        .text(String(index + 1), itemCodeX, position)
        .text(item.productName, descriptionX, position, { width: 180 })
        .text(`${item.quantity} ${item.unit || ''}`, quantityX, position)
        .text(this.formatCurrency(item.unitPrice), priceX, position)
        .text(this.formatCurrency(item.totalPrice), amountX, position);

      // Add SKU as subtext
      doc
        .fontSize(8)
        .fillColor('#888888')
        .text(`SKU: ${item.productSku}`, descriptionX, position + 12, {
          width: 180,
        });

      position += 30;

      // Add a new page if needed
      if (position > 700) {
        doc.addPage();
        position = 50;
      }
    });

    // Summary section
    const summaryTop = position + 20;
    const summaryLeft = 380;

    // Subtotal
    doc
      .fontSize(10)
      .fillColor('#444444')
      .font('Helvetica')
      .text('Subtotal:', summaryLeft, summaryTop)
      .text(
        this.formatCurrency(order.subtotal),
        summaryLeft + 100,
        summaryTop,
        {
          align: 'right',
        },
      );

    // Delivery fee
    doc
      .text('Delivery Fee:', summaryLeft, summaryTop + 20)
      .text(
        this.formatCurrency(order.deliveryFee),
        summaryLeft + 100,
        summaryTop + 20,
        {
          align: 'right',
        },
      );

    // Discount (if any)
    if (order.discount > 0) {
      doc
        .text('Discount:', summaryLeft, summaryTop + 40)
        .text(
          `-${this.formatCurrency(order.discount)}`,
          summaryLeft + 100,
          summaryTop + 40,
          { align: 'right' },
        );
    }

    // Total
    const totalTop = order.discount > 0 ? summaryTop + 60 : summaryTop + 40;
    doc
      .strokeColor('#2e7d32')
      .lineWidth(1)
      .moveTo(summaryLeft, totalTop - 5)
      .lineTo(550, totalTop - 5)
      .stroke();

    doc
      .fontSize(12)
      .fillColor('#2e7d32')
      .font('Helvetica-Bold')
      .text('TOTAL:', summaryLeft, totalTop + 5)
      .text(
        this.formatCurrency(order.totalAmount),
        summaryLeft + 100,
        totalTop + 5,
        {
          align: 'right',
        },
      );

    // Payment information
    doc
      .fontSize(9)
      .fillColor('#666666')
      .font('Helvetica')
      .text(
        `Payment Method: ${this.formatPaymentMethod(order.payment.method)}`,
        50,
        totalTop + 5,
      );

    if (
      order.payment.status === PaymentStatus.SUCCESS &&
      order.payment.paidAt
    ) {
      doc.text(
        `Payment Date: ${this.formatDate(order.payment.paidAt)}`,
        50,
        totalTop + 20,
      );

      if (order.payment.transactionId) {
        doc.text(
          `Transaction ID: ${order.payment.transactionId}`,
          50,
          totalTop + 35,
        );
      }
    }
  }

  /**
   * Generate footer with notes and company info
   */
  private generateFooter(doc: PDFKit.PDFDocument) {
    const pageHeight = doc.page.height;
    const footerTop = pageHeight - 100;

    // Divider line
    doc
      .strokeColor('#cccccc')
      .lineWidth(1)
      .moveTo(50, footerTop - 20)
      .lineTo(550, footerTop - 20)
      .stroke();

    // Notes
    doc
      .fontSize(9)
      .fillColor('#666666')
      .font('Helvetica-Oblique')
      .text('Thank you for your business!', 50, footerTop, { align: 'center' });

    doc
      .fontSize(8)
      .text(
        'For any queries, please contact us at the details above.',
        50,
        footerTop + 15,
        { align: 'center' },
      );

    // Footer bottom
    doc
      .fontSize(8)
      .font('Helvetica')
      .text(
        `© ${new Date().getFullYear()} GoodFarm Africa. All rights reserved.`,
        50,
        footerTop + 40,
        { align: 'center' },
      );
  }

  /**
   * Format date to readable string
   */
  private formatDate(date: Date): string {
    return new Date(date).toLocaleDateString('en-GB', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  /**
   * Format currency to UGX
   */
  private formatCurrency(amount: number): string {
    return `UGX ${amount.toLocaleString('en-UG', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })}`;
  }

  /**
   * Capitalize first letter
   */
  private capitalizeFirst(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  /**
   * Format payment method for display
   */
  private formatPaymentMethod(method: string): string {
    const methods: Record<string, string> = {
      mpesa: 'M-Pesa',
      cash_on_delivery: 'Cash on Delivery',
      bank_transfer: 'Bank Transfer',
      credit: 'Credit',
    };
    return methods[method] || method;
  }
}
