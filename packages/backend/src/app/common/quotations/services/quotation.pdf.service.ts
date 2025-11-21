import { Injectable } from "@nestjs/common";
import { Quotation } from "../quotation.entity";
import { FilesService } from "../../files/files.service";
import { User } from "../../users/user.entity";
import { PDFDocument, StandardFonts, rgb, PDFPage } from "pdf-lib";
import { promises as fs } from "fs";
import path from "path";

@Injectable()
export class QuotationPdfService {
    constructor(private readonly filesService: FilesService) {}

    private numberToWords(num: number): string {
        const ones = [
            "",
            "One",
            "Two",
            "Three",
            "Four",
            "Five",
            "Six",
            "Seven",
            "Eight",
            "Nine",
        ];
        const tens = [
            "",
            "",
            "Twenty",
            "Thirty",
            "Forty",
            "Fifty",
            "Sixty",
            "Seventy",
            "Eighty",
            "Ninety",
        ];
        const teens = [
            "Ten",
            "Eleven",
            "Twelve",
            "Thirteen",
            "Fourteen",
            "Fifteen",
            "Sixteen",
            "Seventeen",
            "Eighteen",
            "Nineteen",
        ];

        if (num === 0) return "Zero";

        const convertHundreds = (n: number): string => {
            let result = "";
            if (n > 99) {
                result += ones[Math.floor(n / 100)] + " Hundred ";
                n %= 100;
            }
            if (n > 19) {
                result += tens[Math.floor(n / 10)] + " ";
                n %= 10;
            } else if (n > 9) {
                result += teens[n - 10] + " ";
                return result.trim();
            }
            if (n > 0) {
                result += ones[n] + " ";
            }
            return result.trim();
        };

        let result = "";
        const crores = Math.floor(num / 10000000);
        const lakhs = Math.floor((num % 10000000) / 100000);
        const thousands = Math.floor((num % 100000) / 1000);
        const hundreds = num % 1000;

        if (crores > 0) result += convertHundreds(crores) + " Crore ";
        if (lakhs > 0) result += convertHundreds(lakhs) + " Lakh ";
        if (thousands > 0) result += convertHundreds(thousands) + " Thousand ";
        if (hundreds > 0) result += convertHundreds(hundreds) + " ";

        return result.trim();
    }

    async generatePdfSnapshot(quotation: Quotation, createdBy: User) {
        const doc = await PDFDocument.create();
        const font = await doc.embedFont(StandardFonts.Helvetica);
        // Bold font for headings
        const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

        const wrapTextLines = (
            text: string | undefined,
            maxWidth: number,
            fontSize = 10
        ): string[] => {
            const lines: string[] = [];
            if (!text) return lines;
            const paragraphs = text.split("\n");
            for (const para of paragraphs) {
                if (!para) {
                    lines.push("");
                    continue;
                }
                const words = para.split(/\s+/);
                let current = "";
                for (const w of words) {
                    const test = current ? `${current} ${w}` : w;
                    const wwidth = font.widthOfTextAtSize(test, fontSize);
                    if (wwidth > maxWidth) {
                        if (current) {
                            lines.push(current);
                            current = w;
                        } else {
                            // single very long word: break by characters
                            let part = "";
                            for (const ch of w) {
                                const testPart = part + ch;
                                if (
                                    font.widthOfTextAtSize(testPart, fontSize) >
                                    maxWidth
                                ) {
                                    if (part) lines.push(part);
                                    part = ch;
                                } else {
                                    part = testPart;
                                }
                            }
                            if (part) current = part;
                        }
                    } else {
                        current = test;
                    }
                }
                if (current) lines.push(current);
                // paragraph separator
                lines.push("");
            }
            return lines;
        };

        // Convert simple HTML content into plain text suitable for PDF rendering.
        // This strips tags and converts block elements into structured blocks
        const parseHtmlToBlocks = (html: string | undefined) => {
            type Block =
                | { type: "heading"; level: number; text: string }
                | { type: "paragraph"; text: string }
                | { type: "ul"; items: string[] }
                | { type: "ol"; items: string[] };

            const blocks: Block[] = [];
            if (!html) return blocks;

            let currentParagraph = "";
            let currentList: string[] | null = null;
            let currentListType: "ul" | "ol" | null = null;
            let currentLi = "";
            let currentHeadingLevel: number | null = null;

            const regex = /<(\/)?(h[1-6]|p|div|ul|ol|li|br)[^>]*>|([^<]+)/gi;
            let m: RegExpExecArray | null;
            while ((m = regex.exec(html))) {
                const [full, closing, tag, text] = m as any;
                if (tag) {
                    const isClosing = !!closing;
                    const t = tag.toLowerCase();
                    if (!isClosing) {
                        // opening tag
                        if (t === "br") {
                            if (
                                currentListType === "ol" ||
                                currentListType === "ul"
                            ) {
                                currentLi += "\n";
                            } else {
                                currentParagraph += "\n";
                            }
                        } else if (t === "li") {
                            currentLi = "";
                        } else if (t === "ul" || t === "ol") {
                            currentList = [];
                            currentListType = t as any;
                        } else if (t.startsWith("h")) {
                            currentHeadingLevel = Number(t.substr(1));
                            currentParagraph = "";
                        } else if (t === "p" || t === "div") {
                            currentParagraph = "";
                        }
                    } else {
                        // closing tag
                        if (t === "li") {
                            if (currentList && typeof currentLi === "string") {
                                currentList.push(currentLi.trim());
                            }
                            currentLi = "";
                        } else if (t === "ul" || t === "ol") {
                            if (currentList) {
                                blocks.push({
                                    type: currentListType as any,
                                    items: currentList,
                                });
                            }
                            currentList = null;
                            currentListType = null;
                        } else if (t.startsWith("h")) {
                            if (currentHeadingLevel !== null) {
                                blocks.push({
                                    type: "heading",
                                    level: currentHeadingLevel,
                                    text: currentParagraph.trim(),
                                });
                            }
                            currentParagraph = "";
                            currentHeadingLevel = null;
                        } else if (t === "p" || t === "div") {
                            if (currentParagraph && currentParagraph.trim()) {
                                blocks.push({
                                    type: "paragraph",
                                    text: currentParagraph.trim(),
                                });
                            }
                            currentParagraph = "";
                        }
                    }
                } else if (text) {
                    // plain text content
                    if (currentListType === "ul" || currentListType === "ol") {
                        currentLi += text;
                    } else if (currentHeadingLevel !== null) {
                        currentParagraph += text;
                    } else {
                        currentParagraph += text;
                    }
                }
            }

            if (currentParagraph && currentParagraph.trim()) {
                blocks.push({
                    type: "paragraph",
                    text: currentParagraph.trim(),
                });
            }
            return blocks;
        };

        const PAGE_WIDTH = 595.28; // A4 portrait
        const PAGE_HEIGHT = 841.89;
        const MARGIN_LEFT = 40;
        const MARGIN_RIGHT = 40;
        const MARGIN_TOP = 60;
        const MARGIN_BOTTOM = 60;

        let embeddedLogo: any = null;
        try {
            const fileEntity = (quotation as any)?.companyLogoFile;

            // Prefer reading the file from local storage when available (avoids outbound fetch
            // issues on some hosting platforms like Render). Fall back to fetching by URL.
            if (fileEntity && fileEntity.key) {
                try {
                    const localPath = this.filesService.getLocalStoragePath();
                    const filePath = path.join(localPath, fileEntity.key);
                    const bytes = await fs.readFile(filePath);
                    try {
                        embeddedLogo = await doc.embedPng(bytes as any);
                    } catch (_) {
                        embeddedLogo = await doc.embedJpg(bytes as any);
                    }
                } catch (localErr) {
                    // local read failed, we'll try HTTP fetch next
                    // eslint-disable-next-line no-console
                    console.warn(
                        "Could not read local logo file, falling back to HTTP fetch:",
                        localErr?.message || localErr
                    );
                }
            }

            if (!embeddedLogo && fileEntity?.url) {
                try {
                    const logoUrl = fileEntity.url;
                    const res = await fetch(logoUrl as any);
                    if (res.ok) {
                        const bytes = await res.arrayBuffer();
                        try {
                            embeddedLogo = await doc.embedPng(bytes);
                        } catch (_) {
                            embeddedLogo = await doc.embedJpg(bytes);
                        }
                    } else {
                        // eslint-disable-next-line no-console
                        console.warn(
                            "Logo fetch returned non-ok status:",
                            res.status,
                            logoUrl
                        );
                    }
                } catch (fetchErr) {
                    // eslint-disable-next-line no-console
                    console.warn(
                        "Failed to fetch logo URL for PDF embedding:",
                        fetchErr?.message || fetchErr
                    );
                }
            }
        } catch (err) {
            // eslint-disable-next-line no-console
            console.warn(
                "Unexpected error while embedding logo into PDF:",
                err?.message || err
            );
        }

        const drawHeader = (page: PDFPage, isFirstPage = false) => {
            const { width, height } = page.getSize();
            const drawText = (
                text: string,
                x: number,
                y: number,
                size = 12,
                bold = false,
                color = rgb(0, 0, 0)
            ) => {
                page.drawText(text, { x, y, size, font, color });
            };

            // Title - allow same template to render Proforma if publicId/title indicate it
            const isProforma =
                String(quotation.publicId || "").startsWith("PI-") ||
                (quotation.title &&
                    String(quotation.title).toLowerCase().includes("proforma"));
            const titleText = isProforma ? "PROFORMA INVOICE" : "QUOTATION";
            const titleWidth = font.widthOfTextAtSize(titleText, 20);
            drawText(
                titleText,
                (width - titleWidth) / 2,
                height - 35,
                20,
                true
            );

            // Line below title
            page.drawLine({
                start: { x: MARGIN_LEFT, y: height - 50 },
                end: { x: width - MARGIN_RIGHT, y: height - 50 },
                thickness: 1,
                color: rgb(0.5, 0.5, 0.5),
            });

            // Draw customer/company/quotation details only on the first page
            if (isFirstPage) {
                // Customer info
                drawText(
                    "Customer:",
                    MARGIN_LEFT,
                    height - MARGIN_TOP - 5,
                    11,
                    true
                );
                if (quotation.customerName) {
                    const leftColWidth = width / 2 - MARGIN_LEFT - 20;
                    const nameLines = wrapTextLines(
                        quotation.customerName,
                        leftColWidth,
                        12
                    );
                    let nameY = height - MARGIN_TOP - 20;
                    for (const l of nameLines) {
                        if (!l) {
                            nameY -= 6;
                            continue;
                        }
                        drawText(l, MARGIN_LEFT, nameY, 12, true);
                        nameY -= 14;
                    }
                }
                if (quotation.customerAddress) {
                    const leftColWidth = width / 2 - MARGIN_LEFT - 20;
                    const addrLines = wrapTextLines(
                        quotation.customerAddress,
                        leftColWidth,
                        10
                    );
                    let addressY = height - MARGIN_TOP - 35;
                    for (const line of addrLines) {
                        if (!line) {
                            addressY -= 8;
                            continue;
                        }
                        drawText(line, MARGIN_LEFT, addressY, 10);
                        addressY -= 12;
                    }
                }

                // Company info
                const rightX = width - MARGIN_RIGHT - 220;
                drawText("Company:", rightX, height - MARGIN_TOP - 5, 11, true);

                if (embeddedLogo) {
                    // Fit the logo to the right column and vertically align with company name
                    const maxWidth = 110; // allow slightly larger width for better visibility
                    const maxHeight = 60; // allow slightly larger height
                    // fallback if pdf-lib image objects don't expose width/height directly
                    const imgWidth = (embeddedLogo.width ||
                        embeddedLogo.size?.width ||
                        200) as number;
                    const imgHeight = (embeddedLogo.height ||
                        embeddedLogo.size?.height ||
                        80) as number;

                    // Scale to fit within bounds while preserving aspect ratio
                    const scaleX = maxWidth / imgWidth;
                    const scaleY = maxHeight / imgHeight;
                    const scale = Math.min(scaleX, scaleY, 1);

                    const finalWidth = imgWidth * scale;
                    const finalHeight = imgHeight * scale;

                    // Position the logo so its vertical center aligns with the company name block
                    const companyTopY = height - MARGIN_TOP - 20; // approx top of company name
                    const companyNameHeight = 16; // approximate height used for company name text
                    const logoY =
                        companyTopY - companyNameHeight / 2 - finalHeight / 2;

                    page.drawImage(embeddedLogo, {
                        x: width - MARGIN_RIGHT - finalWidth,
                        y: logoY,
                        width: finalWidth,
                        height: finalHeight,
                    });
                }

                const rightColWidth = width / 2 - MARGIN_RIGHT - 20;
                const compNameLines = wrapTextLines(
                    quotation.companyName || "ncl",
                    rightColWidth,
                    12
                );
                let compY = height - MARGIN_TOP - 20;
                for (const l of compNameLines) {
                    if (!l) {
                        compY -= 6;
                        continue;
                    }
                    drawText(l, rightX, compY, 12, true);
                    compY -= 14;
                }
                if (quotation.companyAddress) {
                    const companyLines = wrapTextLines(
                        quotation.companyAddress,
                        rightColWidth,
                        10
                    );
                    let companyY = height - MARGIN_TOP - 40;
                    for (const line of companyLines) {
                        if (!line) {
                            companyY -= 8;
                            continue;
                        }
                        drawText(line, rightX, companyY, 10);
                        companyY -= 12;
                    }
                }

                // Document details
                const detailsY = height - MARGIN_TOP - 120;
                const idLabel = isProforma
                    ? "Proforma Number"
                    : "Quotation Number";
                const nameLabel = isProforma ? "PI Name" : "Quotation Name";
                drawText(
                    `${idLabel}: ${quotation.publicId}`,
                    MARGIN_LEFT,
                    detailsY,
                    10
                );
                drawText(
                    `${nameLabel}: ${
                        quotation.title ||
                        (isProforma ? "Proforma Invoice" : "Default Quotation")
                    }`,
                    width - MARGIN_RIGHT - 220,
                    detailsY,
                    10
                );

                const quoteDate = quotation.createdAt
                    ? new Date(quotation.createdAt)
                    : new Date();
                const validUntilDate = quotation.validUntil
                    ? new Date(quotation.validUntil)
                    : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

                drawText(
                    `Quote Date: ${quoteDate.toLocaleDateString("en-GB")}`,
                    MARGIN_LEFT,
                    detailsY - 15,
                    10
                );
                drawText(
                    `Valid Until: ${validUntilDate.toLocaleDateString(
                        "en-GB"
                    )}`,
                    width - MARGIN_RIGHT - 140,
                    detailsY - 15,
                    10
                );

                page.drawLine({
                    start: { x: MARGIN_LEFT, y: detailsY - 30 },
                    end: { x: width - MARGIN_RIGHT, y: detailsY - 30 },
                    thickness: 0.5,
                    color: rgb(0.7, 0.7, 0.7),
                });
            }
        };

        const addPage = (isFirst = false) => {
            const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
            drawHeader(page, isFirst);
            return page;
        };

        // create first page with full details
        let page = addPage(true);
        const { height: pageHeight } = page.getSize();
        let y = pageHeight - 280;

        const drawText = (
            text: string,
            x: number,
            yPos: number,
            size = 12,
            bold = false,
            color = rgb(0, 0, 0)
        ) => {
            page.drawText(text, { x, y: yPos, size, font, color });
        };

        const ensureSpace = (minY: number) => {
            if (y < minY) {
                page = addPage(false);
                // start subsequent pages closer to the top (below title)
                y = page.getSize().height - 100;
            }
        };

        // Products Table Header
        const drawProductsHeader = () => {
            drawText("Products", MARGIN_LEFT, y, 12, true);
            y -= 25;

            const tableY = y;
            const tableWidth = PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;
            const tableHeight = 20;

            page.drawRectangle({
                x: MARGIN_LEFT,
                y: tableY - 15,
                width: tableWidth,
                height: tableHeight,
                color: rgb(0.2, 0.4, 0.8),
            });

            const headerY = tableY - 10;
            const headers = [
                "#",
                "Item Name",
                "Qty",
                "Rate",
                "Discount",
                "Tax",
                "Amount",
            ];
            const columnWidths = [25, 150, 50, 60, 70, 70, 80];
            let currentX = MARGIN_LEFT + 5;

            headers.forEach((header, i) => {
                drawText(header, currentX, headerY, 10, true, rgb(1, 1, 1));
                currentX += columnWidths[i];
            });

            y -= 25;
        };

        drawProductsHeader();

        // Items
        let itemNumber = 1;
        for (const item of quotation.items || []) {
            const qty = Number(item.qty || 0);
            const unitPrice = Number(item.unitPrice || 0);
            const discount = Number(item.discount || 0);
            const tax = Number(item.tax || 0);
            const subtotal = qty * unitPrice;
            const total = subtotal - discount + tax;

            if (y < MARGIN_BOTTOM + 100) {
                page = addPage(false);
                y = page.getSize().height - 100;
                drawProductsHeader();
            }

            drawText(String(itemNumber), MARGIN_LEFT + 5, y, 10);
            drawText(item.name || "Item", MARGIN_LEFT + 30, y, 10);
            drawText(String(qty), MARGIN_LEFT + 180, y, 10);
            drawText(unitPrice.toFixed(2), MARGIN_LEFT + 230, y, 10);
            drawText(discount.toFixed(2), MARGIN_LEFT + 290, y, 10);
            drawText(tax.toFixed(2), MARGIN_LEFT + 360, y, 10);
            drawText(total.toFixed(2), MARGIN_LEFT + 430, y, 10);

            y -= 20;
            itemNumber++;
        }

        // Totals
        if (y < MARGIN_BOTTOM + 120) {
            page = addPage(false);
            y = page.getSize().height - 100;
        }

        y -= 20;

        const subtotal = Number(quotation.subtotal || 0);
        const taxTotal = Number(quotation.taxTotal || 0);
        const discountTotal = Number(quotation.discountTotal || 0);
        const grandTotal = Number(quotation.grandTotal || 0);

        const totalsX = PAGE_WIDTH - MARGIN_RIGHT - 200;
        drawText("Subtotal:", totalsX - 150, y, 10);
        drawText(`AED ${subtotal.toFixed(2)}`, totalsX, y, 10);
        y -= 15;

        drawText("Total Discount:", totalsX - 150, y, 10);
        drawText(`AED ${discountTotal.toFixed(2)}`, totalsX, y, 10);
        y -= 15;

        drawText("Total Tax:", totalsX - 150, y, 10);
        drawText(`AED ${taxTotal.toFixed(2)}`, totalsX, y, 10);
        y -= 25;

        // Total Amount Box
        drawText("Total Amount", MARGIN_LEFT, y, 12, true);

        const totalBoxWidth = 150;
        const totalBoxHeight = 30;
        const totalBoxX = PAGE_WIDTH - MARGIN_RIGHT - totalBoxWidth;
        const totalBoxY = y - 20;

        page.drawRectangle({
            x: totalBoxX,
            y: totalBoxY,
            width: totalBoxWidth,
            height: totalBoxHeight,
            borderColor: rgb(0, 0, 0),
            borderWidth: 1.5,
            color: rgb(0.95, 0.95, 0.95),
        });

        drawText(
            `AED ${grandTotal.toFixed(2)}`,
            totalBoxX + 10,
            totalBoxY + 10,
            12,
            true
        );

        y -= 60;

        // Amount in Words
        // Use integer part for words and provide a safe fallback to avoid 'undefined'
        const amountInteger = Number.isFinite(grandTotal)
            ? Math.floor(grandTotal)
            : 0;
        const amountInWords = this.numberToWords(amountInteger) || "Zero";
        drawText("Amount Chargeable (in words):", MARGIN_LEFT, y, 11, true);
        y -= 15;
        drawText(
            `${amountInWords} Only`,
            MARGIN_LEFT + 15,
            y,
            10,
            false,
            rgb(0.3, 0.3, 0.3)
        );
        y -= 30;

        // Notes (parse HTML blocks and wrap lines) - skip rendering header if no meaningful content
        if (quotation.notes) {
            const noteBlocks = parseHtmlToBlocks(quotation.notes);
            let notePlain = "";
            for (const b of noteBlocks) {
                if (
                    (b as any).type === "heading" ||
                    (b as any).type === "paragraph"
                ) {
                    notePlain += (b as any).text + "\n\n";
                } else if ((b as any).type === "ul") {
                    for (const it of (b as any).items) notePlain += `- ${it}\n`;
                    notePlain += "\n";
                } else if ((b as any).type === "ol") {
                    for (let i = 0; i < (b as any).items.length; i++)
                        notePlain += `${i + 1}. ${(b as any).items[i]}\n`;
                    notePlain += "\n";
                }
            }

            const noteLines = wrapTextLines(
                notePlain,
                PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT - 20,
                10
            );

            // Filter out empty lines so we can detect if there's any real content
            const meaningfulNoteLines = noteLines.filter((l) => l && l.trim());
            if (meaningfulNoteLines.length) {
                page.drawRectangle({
                    x: MARGIN_LEFT,
                    y: y,
                    width: PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT,
                    height: 25,
                    color: rgb(0.9, 0.9, 0.9),
                });
                drawText("Notes", MARGIN_LEFT + 5, y + 8, 11, true);
                y -= 25;

                for (const line of noteLines) {
                    if (!line) {
                        y -= 10;
                        continue;
                    }
                    ensureSpace(MARGIN_BOTTOM + 40);
                    drawText(line, MARGIN_LEFT + 5, y, 10);
                    y -= 12;
                }
            }
        }

        // Terms
        if (quotation.terms && quotation.terms.trim()) {
            // Header for terms
            page.drawRectangle({
                x: MARGIN_LEFT,
                y: y,
                width: PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT,
                height: 18,
                color: rgb(0.9, 0.9, 0.9),
            });
            drawText("Terms and Services", MARGIN_LEFT + 5, y + 5, 11, true);
            y -= 25;

            // Parse terms HTML into structured blocks (headings, paragraphs, lists)
            const blocks = parseHtmlToBlocks(quotation.terms);
            const maxLineWidth = PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT - 20;
            const fontSize = 10;

            for (const block of blocks) {
                if ((block as any).type === "heading") {
                    const b = block as any;
                    const sizes = { 1: 16, 2: 14, 3: 13, 4: 12, 5: 11, 6: 11 };
                    const hSize = sizes[b.level] || 12;
                    const headingLines = wrapTextLines(
                        b.text,
                        maxLineWidth,
                        hSize
                    );
                    for (const hl of headingLines) {
                        ensureSpace(MARGIN_BOTTOM + 40);
                        // draw bold heading
                        page.drawText(hl, {
                            x: MARGIN_LEFT + 5,
                            y,
                            size: hSize,
                            font: fontBold,
                            color: rgb(0, 0, 0),
                        });
                        y -= hSize + 4;
                    }
                    y -= 4;
                    continue;
                }

                if ((block as any).type === "paragraph") {
                    const p = block as any;
                    const paraLines = wrapTextLines(
                        p.text,
                        maxLineWidth,
                        fontSize
                    );
                    for (const pl of paraLines) {
                        if (!pl) {
                            y -= 10;
                            continue;
                        }
                        ensureSpace(MARGIN_BOTTOM + 40);
                        drawText(pl, MARGIN_LEFT + 5, y, fontSize);
                        y -= 12;
                    }
                    y -= 4;
                    continue;
                }

                if ((block as any).type === "ul") {
                    const ul = block as any;
                    for (const item of ul.items) {
                        const text = `• ${item}`;
                        const itemLines = wrapTextLines(
                            text,
                            maxLineWidth - 10,
                            fontSize
                        );
                        let first = true;
                        for (const il of itemLines) {
                            ensureSpace(MARGIN_BOTTOM + 40);
                            if (first) {
                                drawText(il, MARGIN_LEFT + 10, y, fontSize);
                                first = false;
                            } else {
                                // subsequent wrapped lines align with text start
                                drawText(il, MARGIN_LEFT + 18, y, fontSize);
                            }
                            y -= 12;
                        }
                        y -= 2;
                    }
                    y -= 4;
                    continue;
                }

                if ((block as any).type === "ol") {
                    const ol = block as any;
                    for (let i = 0; i < ol.items.length; i++) {
                        const item = ol.items[i];
                        const prefix = `${i + 1}. `;
                        const text = `${prefix}${item}`;
                        const itemLines = wrapTextLines(
                            text,
                            maxLineWidth - 10,
                            fontSize
                        );
                        let first = true;
                        for (const il of itemLines) {
                            ensureSpace(MARGIN_BOTTOM + 40);
                            if (first) {
                                drawText(il, MARGIN_LEFT + 10, y, fontSize);
                                first = false;
                            } else {
                                drawText(il, MARGIN_LEFT + 18, y, fontSize);
                            }
                            y -= 12;
                        }
                        y -= 2;
                    }
                    y -= 4;
                    continue;
                }
            }
        }

        // Footer Page Numbers
        const pageCount = doc.getPageCount();
        for (let i = 0; i < pageCount; i++) {
            const p = doc.getPage(i);
            const label = `Page ${i + 1} of ${pageCount}`;
            p.drawText(label, {
                x: PAGE_WIDTH / 2 - font.widthOfTextAtSize(label, 9) / 2,
                y: MARGIN_BOTTOM - 15,
                size: 9,
                font,
                color: rgb(0.6, 0.6, 0.6),
            });
        }

        const pdfBytes = await doc.save();

        const file = await this.filesService.uploadFile({
            file: {
                fieldname: "file",
                originalname: `${quotation.publicId}.pdf`,
                encoding: "7bit",
                mimetype: "application/pdf",
                buffer: Buffer.from(pdfBytes),
                size: pdfBytes.byteLength,
            },
            createdBy,
        });

        return file;
    }
}
