import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Quotation, QuotationItem, QuotationStatus } from "./quotation.entity";
import { Proforma, ProformaItem } from "./proforma.entity";
import { User } from "../users/user.entity";
import { QuotationPdfService } from "./services/quotation.pdf.service";
import { MailerService } from "../mailer/mailer.service";

@Injectable()
export class QuotationsService {
    constructor(
        @InjectRepository(Quotation)
        private readonly quotationsRepository: Repository<Quotation>,
        @InjectRepository(QuotationItem)
        private readonly quotationItemsRepository: Repository<QuotationItem>,
        @InjectRepository(Proforma)
        private readonly proformasRepository: Repository<Proforma>,
        @InjectRepository(ProformaItem)
        private readonly proformaItemsRepository: Repository<ProformaItem>,
        private readonly quotationPdfService: QuotationPdfService,
        private readonly mailerService: MailerService
    ) {}

    async getNextNumber(workspaceId: number): Promise<number> {
        const { max } = await this.quotationsRepository
            .createQueryBuilder("q")
            .select("COALESCE(MAX(q.number), 0)", "max")
            .where("q.workspaceId = :workspaceId", { workspaceId })
            .getRawOne<{ max: number }>();
        return (max || 0) + 1;
    }

    buildPublicId(num: number) {
        return `QT-${num}`;
    }

    buildProformaPublicId(num: number) {
        return `PI-${num}`;
    }

    async getNextProformaNumber(workspaceId: number): Promise<number> {
        const { max } = await this.proformasRepository
            .createQueryBuilder("p")
            .select("COALESCE(MAX(p.number), 0)", "max")
            .where("p.workspaceId = :workspaceId", { workspaceId })
            .getRawOne<{ max: number }>();
        return (max || 0) + 1;
    }

    async createDraft({
        workspaceId,
        createdBy,
        data,
    }: {
        workspaceId: number;
        createdBy: User;
        data?: Partial<Quotation> & { items?: Partial<QuotationItem>[] };
    }): Promise<Quotation> {
        const number = await this.getNextNumber(workspaceId);
        const q = this.quotationsRepository.create({
            number,
            publicId: this.buildPublicId(number),
            status: QuotationStatus.DRAFT,
            version: 1,
            workspaceId,
            createdBy,
            title: data?.title ?? `Quotation ${number}`,
            notes: data?.notes,
            terms: data?.terms,
            validUntil: data?.validUntil,
            customerCardId: data?.customerCardId,
            customerName: data?.customerName,
            customerAddress: data?.customerAddress,
            companyName: data?.companyName,
            companyAddress: data?.companyAddress,
            subtotal: "0",
            taxTotal: "0",
            discountTotal: "0",
            grandTotal: "0",
        });
        const saved = await this.quotationsRepository.save(q);
        if (data?.items?.length) {
            await this.saveItems(saved.id, data.items);
        }
        return this.findOne(saved.id);
    }

    async saveItems(
        quotationId: number,
        items: Partial<QuotationItem>[]
    ): Promise<QuotationItem[]> {
        await this.quotationItemsRepository.delete({ quotationId });
        const created = items.map((i, idx) =>
            this.quotationItemsRepository.create({
                quotationId,
                name: i.name || "Item",
                qty: String(i.qty ?? 1),
                unitPrice: String(i.unitPrice ?? 0),
                discount: String(i.discount ?? 0),
                tax: String(i.tax ?? 0),
                order: i.order ?? idx,
            })
        );
        return this.quotationItemsRepository.save(created);
    }

    async updateDraft(
        id: number,
        data: Partial<Quotation> & { items?: Partial<QuotationItem>[] }
    ): Promise<Quotation> {
        const q = await this.findOne(id);
        if (q.status !== QuotationStatus.DRAFT) return q;
        await this.quotationsRepository.update(id, {
            title: data.title ?? q.title,
            notes: data.notes ?? q.notes,
            terms: data.terms ?? q.terms,
            validUntil: data.validUntil ?? q.validUntil,
            customerCardId: data.customerCardId ?? q.customerCardId,
            customerName: data.customerName ?? q.customerName,
            customerAddress: data.customerAddress ?? q.customerAddress,
            companyName: data.companyName ?? q.companyName,
            companyAddress: data.companyAddress ?? q.companyAddress,
            companyLogoFileId:
                (data as any).companyLogoFileId ?? q.companyLogoFileId,
            subtotal: data.subtotal ?? q.subtotal,
            taxTotal: data.taxTotal ?? q.taxTotal,
            discountTotal: data.discountTotal ?? q.discountTotal,
            grandTotal: data.grandTotal ?? q.grandTotal,
        });
        if (data.items) await this.saveItems(id, data.items);
        return this.findOne(id);
    }

    async send(id: number, user: User): Promise<Quotation> {
        const q = await this.findOne(id);
        if (q.status !== QuotationStatus.DRAFT) return q;
        // Generate PDF snapshot before marking as sent
        const file = await this.quotationPdfService.generatePdfSnapshot(
            q,
            user
        );
        await this.quotationsRepository.update(id, {
            status: QuotationStatus.SENT,
            pdfFileId: file.id,
        } as any);
        return this.findOne(id);
    }

    async preview(id: number, user: User): Promise<Quotation> {
        const q = await this.findOne(id);
        const file = await this.quotationPdfService.generatePdfSnapshot(
            q,
            user
        );
        await this.quotationsRepository.update(id, {
            pdfFileId: file.id,
        } as any);
        return this.findOne(id);
    }

    async revise(id: number, createdBy: User): Promise<Quotation> {
        const q = await this.findOne(id);
        const number = q.number; // keep same number
        const newVersion = (q.version || 1) + 1;
        const clone: Partial<Quotation> = {
            number,
            publicId: this.buildPublicId(number),
            version: newVersion,
            rootId: q.rootId ?? q.id,
            status: QuotationStatus.DRAFT,
            workspaceId: q.workspaceId,
            createdBy,
            title: q.title,
            notes: q.notes,
            terms: q.terms,
            validUntil: q.validUntil,
            customerCardId: q.customerCardId,
            customerName: q.customerName,
            subtotal: q.subtotal,
            taxTotal: q.taxTotal,
            discountTotal: q.discountTotal,
            grandTotal: q.grandTotal,
        };
        const created = await this.quotationsRepository.save(
            this.quotationsRepository.create(clone)
        );
        const items = (q.items || []).map((i) => ({
            name: i.name,
            qty: i.qty,
            unitPrice: i.unitPrice,
            discount: i.discount,
            tax: i.tax,
            order: i.order,
        }));
        await this.saveItems(created.id, items);
        return this.findOne(created.id);
    }

    async list({
        workspaceId,
        keyword,
        limit = 20,
        offset = 0,
    }: {
        workspaceId: number;
        keyword?: string;
        limit?: number | string;
        offset?: number | string;
    }): Promise<Quotation[]> {
        const qb = this.quotationsRepository
            .createQueryBuilder("q")
            .leftJoinAndSelect("q.items", "item")
            .where("q.workspaceId = :workspaceId", { workspaceId })
            .orderBy("q.createdAt", "DESC")
            .limit(Number(limit) || 20)
            .offset(Number(offset) || 0);
        if (keyword) {
            qb.andWhere(
                "(q.publicId ILIKE :k OR q.title ILIKE :k OR q.customerName ILIKE :k)",
                { k: `%${keyword}%` }
            );
        }
        return qb.getMany();
    }

    async findOne(id: number): Promise<Quotation> {
        return this.quotationsRepository.findOneOrFail({
            where: { id },
            relations: { items: true },
        });
    }

    async deleteMany(ids: number[]): Promise<{ count: number }> {
        if (!ids?.length) return { count: 0 };
        const result = await this.quotationsRepository.delete(ids);
        return { count: result.affected || 0 };
    }

    async generateProformaFromQuotation(id: number, user: User): Promise<Proforma> {
        const q = await this.findOne(id);

        // Create proforma header
        const number = await this.getNextProformaNumber(q.workspaceId);
        const proforma = this.proformasRepository.create({
            number,
            publicId: this.buildProformaPublicId(number),
            title: "Proforma Invoice",
            rootQuotationId: q.id,
            workspaceId: q.workspaceId,
            createdBy: user,
        } as any);
        const _saved = await this.proformasRepository.save(proforma);
        const created = Array.isArray(_saved) ? (_saved[0] as Proforma) : (_saved as Proforma);

        // Duplicate items
        const items = (q.items || []).map((i) => ({
            proformaId: created.id,
            name: i.name,
            qty: i.qty,
            unitPrice: i.unitPrice,
            discount: i.discount,
            tax: i.tax,
            order: i.order,
        }));
        if (items.length) await this.proformaItemsRepository.save(items as any[]);

        // Generate PDF snapshot using existing PDF generator (pass a quotation-shaped object)
        const fakeQuotationForPdf = Object.assign({}, q, {
            publicId: created.publicId,
            title: created.title,
            id: created.id,
        });
        const file = await this.quotationPdfService.generatePdfSnapshot(
            (fakeQuotationForPdf as unknown) as Quotation,
            user
        );

        await this.proformasRepository.update(created.id, { pdfFileId: file.id } as any);

        return this.proformasRepository.findOneOrFail({ where: { id: created.id } });
    }

    async findProforma(id: number): Promise<Proforma> {
        return this.proformasRepository.findOneOrFail({ where: { id }, relations: { items: true } });
    }

    async listProformasForQuotation(quotationId: number): Promise<Proforma[]> {
        return this.proformasRepository.find({
            where: { rootQuotationId: quotationId },
            order: { createdAt: 'DESC' },
            relations: { items: true, pdfFile: true },
        });
    }

    async previewProforma(id: number, user: User): Promise<Proforma> {
        const p = await this.findProforma(id);

        // Use linked quotation as data source if available
        let sourceQuotation: Quotation | null = null;
        if (p.rootQuotationId) sourceQuotation = await this.findOne(p.rootQuotationId);

        const fakeQuotationForPdf = Object.assign({}, sourceQuotation || {}, {
            publicId: p.publicId,
            title: p.title || 'Proforma Invoice',
            items: (p.items || []).map((i) => ({ name: i.name, qty: i.qty, unitPrice: i.unitPrice, discount: i.discount, tax: i.tax, order: i.order })),
        }) as unknown as Quotation;

        const file = await this.quotationPdfService.generatePdfSnapshot(fakeQuotationForPdf, user);
        await this.proformasRepository.update(p.id, { pdfFileId: file.id } as any);
        return this.findProforma(p.id);
    }

    async sendProforma(id: number, user: User, customerEmail: string): Promise<Proforma> {
        const p = await this.findProforma(id);

        // Ensure we have a PDF
        let pdfFile = p.pdfFile;
        if (!pdfFile) {
            await this.previewProforma(id, user);
            pdfFile = (await this.findProforma(id)).pdfFile;
        }

        // Use linked quotation customer info if proforma doesn't have it
        let customerName = (p as any).customerName as string | undefined;
        if (!customerName && p.rootQuotationId) {
            try {
                const src = await this.findOne(p.rootQuotationId);
                customerName = src.customerName;
            } catch (_) {
                // ignore
            }
        }

        const subject = `Proforma Invoice ${p.publicId} - ${p.title || 'Proforma Invoice'}`;
        const html = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2>Proforma Invoice ${p.publicId}</h2>
                <p>Dear ${customerName || 'Valued Customer'},</p>
                <p>Please find attached your proforma invoice.</p>
            </div>
        `;

        await this.mailerService.sendEmail({
            to: customerEmail,
            subject,
            html,
            attachments: [
                {
                    filename: `proforma-${p.publicId}.pdf`,
                    path: pdfFile.url,
                    contentType: 'application/pdf',
                },
            ],
        });

        return this.findProforma(id);
    }

    async sendEmail(
        id: number,
        user: User,
        customerEmail: string
    ): Promise<Quotation> {
        const q = await this.findOne(id);

        // Generate PDF if not exists
        let pdfFile = q.pdfFile;
        if (!pdfFile) {
            const file = await this.quotationPdfService.generatePdfSnapshot(
                q,
                user
            );
            await this.quotationsRepository.update(id, {
                pdfFileId: file.id,
            } as any);
            pdfFile = file;
        }

        // Create email content
        const subject = `Quotation ${q.publicId} - ${q.title || "Quotation"}`;
        const html = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; word-wrap: break-word; word-break: break-word; white-space: normal;">
                <h2 style="color: #333;">Quotation ${q.publicId}</h2>
                <p>Dear ${q.customerName || "Valued Customer"},</p>
                <p>Please find attached your quotation.</p>
                <p><strong>Quotation Details:</strong></p>
                <ul>
                    <li>Quotation Number: ${q.publicId}</li>
                    <li>Valid Until: ${
                        q.validUntil
                            ? new Date(q.validUntil).toLocaleDateString()
                            : "N/A"
                    }</li>
                    <li>Total Amount: $${q.grandTotal}</li>
                </ul>
                ${q.notes ? `<p><strong>Notes:</strong><br>${q.notes}</p>` : ""}
                <p>Thank you for your business!</p>
                <p>Best regards,<br>Dravox</p>
            </div>
        `;

        // Send email with PDF attachment
        await this.mailerService.sendEmail({
            to: customerEmail,
            subject,
            html,
            attachments: [
                {
                    filename: `quotation-${q.publicId}.pdf`,
                    path: pdfFile.url,
                    contentType: "application/pdf",
                },
            ],
        });

        // Update quotation status to sent
        await this.quotationsRepository.update(id, {
            status: QuotationStatus.SENT,
        });

        return this.findOne(id);
    }
}
