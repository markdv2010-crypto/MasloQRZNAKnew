import { jsPDF } from 'jspdf';
import { ExtractedCode } from './pdfProcessor';

export interface PdfOptions {
    columns: number;
    rows: number;
    margin: number;
    showCutLines: boolean;
    showGtin: boolean;
    showProductName: boolean;
    orientation: 'portrait' | 'landscape';
    codeScale: number;
    useFixedSize?: boolean;
    fixedSizeMm?: number;
}

export async function generateGridPdf(codes: ExtractedCode[], options: PdfOptions) {
    const { columns, rows, margin, showCutLines, showGtin, showProductName, orientation, codeScale, useFixedSize, fixedSizeMm = 40 } = options;
    const pdf = new jsPDF({
        orientation: orientation,
        unit: 'mm',
        format: 'a4'
    });

    // Load a font that supports Cyrillic
    try {
        const fontUrl = 'https://cdn.jsdelivr.net/gh/googlefonts/roboto@main/src/hinted/Roboto-Regular.ttf';
        const response = await fetch(fontUrl);
        const arrayBuffer = await response.arrayBuffer();
        const bytes = new Uint8Array(arrayBuffer);
        let binary = '';
        for (let i = 0; i < bytes.byteLength; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        const base64Font = btoa(binary);
        
        pdf.addFileToVFS('Roboto-Regular.ttf', base64Font);
        pdf.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
        pdf.setFont('Roboto');
    } catch (e) {
        console.error('Failed to load Cyrillic font, falling back to default (may show garbled text)', e);
    }

    const pageWidth = orientation === 'portrait' ? 210 : 297;
    const pageHeight = orientation === 'portrait' ? 297 : 210;
    const contentWidth = pageWidth - 2 * margin;
    const contentHeight = pageHeight - 2 * margin;

    // Determine grid dimensions
    let finalColumns = columns;
    let finalRows = rows;
    let cellWidth = contentWidth / columns;
    let cellHeight = contentHeight / rows;

    if (useFixedSize) {
        cellWidth = fixedSizeMm;
        cellHeight = fixedSizeMm + (showGtin ? 8 : 0) + (showProductName ? 10 : 0); // Add space for GTIN and Product Name if needed
        finalColumns = Math.floor(contentWidth / cellWidth);
        finalRows = Math.floor(contentHeight / cellHeight);
    }

    let currentCodeIndex = 0;

    while (currentCodeIndex < codes.length) {
        if (currentCodeIndex > 0) {
            pdf.addPage();
        }

        if (showCutLines) {
            pdf.setDrawColor(200, 200, 200);
            pdf.setLineWidth(0.1);
            // Vertical lines
            for (let c = 0; c <= finalColumns; c++) {
                const x = margin + c * cellWidth;
                pdf.line(x, margin, x, margin + finalRows * cellHeight);
            }
            // Horizontal lines
            for (let r = 0; r <= finalRows; r++) {
                const y = margin + r * cellHeight;
                pdf.line(margin, y, margin + finalColumns * cellWidth, y);
            }
        }

        for (let r = 0; r < finalRows; r++) {
            for (let c = 0; c < finalColumns; c++) {
                if (currentCodeIndex >= codes.length) break;

                const code = codes[currentCodeIndex];
                const x = margin + c * cellWidth;
                const y = margin + r * cellHeight;

                const padding = 2;
                let imgSize = useFixedSize ? fixedSizeMm - 2 * padding : Math.min(cellWidth - 2 * padding, cellHeight - 2 * padding - (showGtin ? 4 : 0) - (showProductName ? 6 : 0));
                imgSize *= codeScale;

                const imgX = x + (cellWidth - imgSize) / 2;
                const imgY = y + padding + (showProductName ? 6 : 0) + (useFixedSize ? (fixedSizeMm - 2 * padding - imgSize) / 2 : (cellHeight - padding - (showGtin ? 4 : 0) - (showProductName ? 6 : 0) - imgSize) / 2);

                pdf.addImage(code.imageUrl, 'PNG', imgX, imgY, imgSize, imgSize);

                if (showProductName && code.productName) {
                    pdf.setFont('Roboto', 'normal');
                    pdf.setFontSize(6);
                    pdf.setTextColor(0, 0, 0);
                    const nameY = imgY - 1;
                    const splitName = pdf.splitTextToSize(code.productName, cellWidth - 4);
                    pdf.text(splitName, x + cellWidth / 2, nameY, { align: 'center' });
                }

                if (showGtin) {
                    pdf.setFont('Roboto', 'normal');
                    pdf.setFontSize(7);
                    pdf.setTextColor(0, 0, 0);
                    const gtinY = useFixedSize ? y + fixedSizeMm + (showProductName ? 10 : 4) : imgY + imgSize + 3;
                    pdf.text(code.gtin, x + cellWidth / 2, gtinY, { align: 'center' });
                }

                currentCodeIndex++;
            }
        }
    }

    pdf.save('chestny-znak-grid.pdf');
}
