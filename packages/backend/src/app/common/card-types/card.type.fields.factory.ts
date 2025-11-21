import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { FieldTypes, WorkspaceTypes } from "@tillywork/shared";
import { Repository } from "typeorm";
import { FieldsService } from "../fields/fields.service";
import { CardType } from "./card.type.entity";

interface FieldDefinition {
    name: string;
    type: FieldTypes;
    slug: string;
    icon: string;
    isTitle?: boolean;
    isDescription?: boolean;
    isAssignee?: boolean;
    isPinned?: boolean;
    items?: { item: string; color?: string }[];
    dataCardTypeName?: string;
    required?: boolean;
    multiple?: boolean;
}

@Injectable()
export class CardTypeFieldsFactory {
    constructor(
        private fieldsService: FieldsService,
        @InjectRepository(CardType)
        private cardTypesRepo: Repository<CardType>
    ) {}

    private getRandomColor(): string {
        return (
            "#" +
            Math.floor(Math.random() * 16777215)
                .toString(16)
                .padStart(6, "0")
        );
    }

    private readonly pmFields: FieldDefinition[] = [
        {
            name: "Title",
            slug: "title",
            type: FieldTypes.TEXT,
            isTitle: true,
            icon: "mdi-text-recognition",
            required: true,
        },
        {
            name: "Description",
            type: FieldTypes.RICH,
            slug: "description",
            icon: "mdi-text-box",
            isDescription: true,
        },
        {
            name: "Assignee",
            type: FieldTypes.USER,
            slug: "assignee",
            icon: "mdi-account",
            isPinned: true,
            isAssignee: true,
        },
        {
            name: "Due At",
            type: FieldTypes.DATETIME,
            slug: "due_at",
            icon: "mdi-calendar",
            isPinned: true,
        },
        {
            name: "Starts At",
            type: FieldTypes.DATETIME,
            slug: "starts_at",
            icon: "mdi-calendar",
        },
    ];

    private readonly contactFields: FieldDefinition[] = [
        {
            name: "First Name",
            type: FieldTypes.TEXT,
            slug: "first_name",
            icon: "mdi-text-account",
            isTitle: true,
        },
        {
            name: "Last Name",
            type: FieldTypes.TEXT,
            slug: "last_name",
            icon: "mdi-text-account",
        },
        {
            name: "Email",
            type: FieldTypes.EMAIL,
            slug: "email",
            icon: "mdi-email",
        },
        {
            name: "Phone",
            type: FieldTypes.NUMBER,
            slug: "phone",
            icon: "mdi-phone",
        },
        {
            name: "Address",
            type: FieldTypes.TEXT,
            slug: "address",
            icon: "mdi-map-marker",
        },
        {
            name: "Job Title",
            type: FieldTypes.TEXT,
            slug: "job_title",
            icon: "mdi-briefcase",
        },
        {
            name: "Contact Type",
            type: FieldTypes.DROPDOWN,
            slug: "contact_type",
            icon: "mdi-circle-slice-8",
            isPinned: true,
            items: [
                { item: "Customer" },
                { item: "Vendor" },
                { item: "Partner" },
                { item: "Other" },
            ],
        },
        {
            name: "Company",
            type: FieldTypes.CARD,
            slug: "company",
            icon: "mdi-domain",
            dataCardTypeName: "Company",
        },
    ];

    private readonly companyFields: FieldDefinition[] = [
        {
            name: "Name",
            type: FieldTypes.TEXT,
            slug: "name",
            icon: "mdi-domain",
            isTitle: true,
        },
        {
            name: "Website",
            type: FieldTypes.URL,
            slug: "website",
            icon: "mdi-web",
        },
        {
            name: "Establishment Year",
            type: FieldTypes.NUMBER,
            slug: "establishment_year",
            icon: "mdi-calendar-range",
        },
        {
            name: "Annual Revenue",
            type: FieldTypes.CURRENCY,
            slug: "annual_revenue",
            icon: "mdi-currency-usd",
        },
        {
            name: "Address",
            type: FieldTypes.TEXT,
            slug: "address",
            icon: "mdi-map-marker",
        },
        {
            name: "Industry",
            type: FieldTypes.TEXT,
            slug: "industry",
            icon: "mdi-office-building-cog",
        },
        {
            name: "Company Size",
            type: FieldTypes.NUMBER,
            slug: "company_size",
            icon: "mdi-numeric",
        },
        {
            name: "Linkedin URL",
            type: FieldTypes.URL,
            slug: "linkedin_url",
            icon: "mdi-linkedin",
        },
        {
            name: "Description",
            type: FieldTypes.RICH,
            slug: "description",
            icon: "mdi-text-box",
            isDescription: true,
        },
    ];

    private readonly dealFields: FieldDefinition[] = [
        {
            name: "Deal Name",
            type: FieldTypes.TEXT,
            slug: "name",
            icon: "mdi-handshake",
            isTitle: true,
            required: true,
        },
        {
            name: "Deal Stage",
            type: FieldTypes.LABEL,
            slug: "stages",
            icon: "mdi-circle-slice-8",
            isPinned: true,
            items: [
                { item: "New Deal", color: this.getRandomColor() },
                { item: "Qualified Deal", color: this.getRandomColor() },
                { item: "Closed Won", color: this.getRandomColor() },
                { item: "Closed Lost", color: this.getRandomColor() },
                { item: "Unqualified", color: this.getRandomColor() },
                { item: "In Progress", color: this.getRandomColor() },
            ],
        },

        {
            // Relation to Product
            name: "Product",
            type: FieldTypes.CARD,
            slug: "product",
            icon: "mdi-package-variant",
            isPinned: true,
            dataCardTypeName: "Product",
        },
        {
            // Display label changed from "Owner" -> "Assign" (keeps same slug/functionality)
            name: "Assign",
            type: FieldTypes.USER,
            slug: "assignee",
            icon: "mdi-account",
            isPinned: true,
            isAssignee: true,
        },
        {
            // Deal value (currency)
            name: "Deal Value",
            type: FieldTypes.CURRENCY,
            slug: "value",
            icon: "mdi-currency-usd",
            isPinned: true,
        },
        {
            // Contact relation
            name: "Contact",
            type: FieldTypes.CARD,
            slug: "contact",
            icon: "mdi-account",
            isPinned: true,
            dataCardTypeName: "Contact",
        },
        {
            name: "Expected Close Date",
            type: FieldTypes.DATE,
            slug: "expected_close_date",
            icon: "mdi-draw",
        },
        {
            name: "Close Probability",
            type: FieldTypes.PERCENTAGE,
            slug: "closing_probability",
            icon: "mdi-speedometer",
        },
        {
            // Forecast numeric value separate from deal value
            name: "Forecast Value",
            type: FieldTypes.NUMBER,
            slug: "forecast_value",
            icon: "mdi-trending-up",
        },
        {
            // Last interaction timestamp
            name: "Last Interaction",
            type: FieldTypes.DATETIME,
            slug: "last_interaction",
            icon: "mdi-history",
        },
        {
            // Quotes & Invoices - file uploads, allow multiple
            name: "Quotes & Invoices",
            type: FieldTypes.FILE,
            slug: "quotes_invoices",
            icon: "mdi-file-document",
            multiple: true,
        },
        {
            name: "Description",
            type: FieldTypes.RICH,
            slug: "description",
            icon: "mdi-text-box",
            isDescription: true,
        },
    ];

    private productFields: FieldDefinition[] = [
        {
            name: "Name",
            slug: "name",
            type: FieldTypes.TEXT,
            isTitle: true,
            icon: "mdi-text-recognition",
            required: true,
        },
        {
            name: "Unit Price",
            slug: "unitPrice",
            type: FieldTypes.NUMBER,
            icon: "mdi-currency-usd",
            required: true,
        },
        {
            name: "SKU",
            slug: "sku",
            type: FieldTypes.TEXT,
            icon: "mdi-barcode",
            required: false,
        },
        {
            name: "Product Type",
            type: FieldTypes.LABEL,
            slug: "product_type",
            icon: "mdi-cube",
            isPinned: true,
            items: [
                { item: "Product", color: this.getRandomColor() },
                { item: "Equipment", color: this.getRandomColor() },
                { item: "Service", color: this.getRandomColor() },
                { item: "Subscription", color: this.getRandomColor() },
                { item: "Software", color: this.getRandomColor() },
                { item: "Consulting", color: this.getRandomColor() },
                { item: "Other", color: this.getRandomColor() },
            ],
        },
        {
            name: "Total Quantity",
            slug: "totalQuantity",
            type: FieldTypes.NUMBER,
            icon: "mdi-numeric",
            required: false,
        },
        {
            name: "Tax Rate",
            slug: "taxRate",
            type: FieldTypes.NUMBER,
            icon: "mdi-percent",
            required: false,
        },
        {
            name: "Description",
            slug: "description",
            type: FieldTypes.RICH,
            icon: "mdi-text-box",
            isDescription: true,
        },
    ];

    private readonly leadFields: FieldDefinition[] = [
        // Contact fields with contact_ prefix
        {
            name: "Contact First Name",
            type: FieldTypes.TEXT,
            slug: "contact_first_name",
            icon: "mdi-text-account",
            isTitle: true,
            required: true,
        },
        {
            name: "Contact Last Name",
            type: FieldTypes.TEXT,
            slug: "contact_last_name",
            icon: "mdi-text-account",
        },
        {
            name: "Contact Email",
            type: FieldTypes.EMAIL,
            slug: "contact_email",
            icon: "mdi-email",
        },
        {
            name: "Contact Phone",
            type: FieldTypes.NUMBER,
            slug: "contact_phone",
            icon: "mdi-phone",
        },
        {
            name: "Contact Address",
            type: FieldTypes.TEXT,
            slug: "contact_address",
            icon: "mdi-map-marker",
        },
        {
            name: "Contact Job Title",
            type: FieldTypes.TEXT,
            slug: "contact_job_title",
            icon: "mdi-briefcase",
        },
        {
            name: "Contact Type",
            type: FieldTypes.DROPDOWN,
            slug: "contact_contact_type",
            icon: "mdi-circle-slice-8",
            isPinned: true,
            items: [
                { item: "Customer" },
                { item: "Vendor" },
                { item: "Partner" },
                { item: "Other" },
            ],
        },

        // Company fields with company_ prefix
        {
            name: "Company Name",
            type: FieldTypes.TEXT,
            slug: "company_name",
            icon: "mdi-domain",
            isTitle: false,
        },
        {
            name: "Company Website",
            type: FieldTypes.URL,
            slug: "company_website",
            icon: "mdi-web",
        },
        {
            name: "Company Establishment Year",
            type: FieldTypes.NUMBER,
            slug: "company_establishment_year",
            icon: "mdi-calendar-range",
        },
        {
            name: "Company Annual Revenue",
            type: FieldTypes.CURRENCY,
            slug: "company_annual_revenue",
            icon: "mdi-currency-usd",
        },
        {
            name: "Company Address",
            type: FieldTypes.TEXT,
            slug: "company_address",
            icon: "mdi-map-marker",
        },
        {
            name: "Company Industry",
            type: FieldTypes.TEXT,
            slug: "company_industry",
            icon: "mdi-office-building-cog",
        },
        {
            name: "Company Size",
            type: FieldTypes.NUMBER,
            slug: "company_company_size",
            icon: "mdi-numeric",
        },
        {
            name: "Company Linkedin URL",
            type: FieldTypes.URL,
            slug: "company_linkedin_url",
            icon: "mdi-linkedin",
        },
        {
            name: "Company Description",
            type: FieldTypes.RICH,
            slug: "company_description",
            icon: "mdi-text-box",
            isDescription: true,
        },
    ];

    private getFieldsForCardType(cardType: CardType): FieldDefinition[] {
        if (cardType.workspace.type === WorkspaceTypes.CRM) {
            switch (cardType.name) {
                case "Deal":
                    return this.dealFields;
                case "Company":
                    return this.companyFields;
                case "Contact":
                    return this.contactFields;
                case "Lead":
                    return this.leadFields;
                case "Product":
                    return this.productFields;
                default:
                    // For custom CRM card types, provide essential fields for table display
                    return this.getDefaultCrmFields(cardType);
            }
        }
        return this.pmFields;
    }

    private getDefaultCrmFields(cardType: CardType): FieldDefinition[] {
        return [
            {
                name: "Name",
                slug: "name",
                type: FieldTypes.TEXT,
                isTitle: true,
                icon: "mdi-text-recognition",
                required: true,
            },
            {
                name: "Lead Stage",
                type: FieldTypes.LABEL,
                slug: "lead_stage",
                icon: "mdi-circle-slice-8",
                isPinned: true,
                items: [
                    { item: "New Lead", color: this.getRandomColor() },
                    { item: "Engaged", color: this.getRandomColor() },
                    { item: "Qualified Lead", color: this.getRandomColor() },
                    { item: "Contacted", color: this.getRandomColor() },
                    { item: "Nurture", color: this.getRandomColor() },
                    { item: "Customer", color: this.getRandomColor() },
                    { item: "Unqualified", color: this.getRandomColor() },
                    { item: "Bad timing", color: this.getRandomColor() },
                ],
            },
            {
                name: "Description",
                type: FieldTypes.RICH,
                slug: "description",
                icon: "mdi-text-box",
                isDescription: true,
            },
        ];
    }

    async createFields(cardType: CardType): Promise<void> {
        const fields = this.getFieldsForCardType(cardType);

        for (const field of fields) {
            let dataCardType;

            if (field.dataCardTypeName) {
                dataCardType = await this.cardTypesRepo.findOne({
                    where: {
                        name: field.dataCardTypeName,
                        workspace: {
                            id: cardType.workspace.id,
                        },
                    },
                });
            }

            await this.fieldsService.create({
                ...field,
                workspaceId: cardType.workspace.id,
                cardType,
                dataCardType,
            });
        }
    }
}
