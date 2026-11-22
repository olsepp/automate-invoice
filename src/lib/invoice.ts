/** Merit item (ArticleCode) for forest material, sold in tm (tihumeeter). */
export const FOREST_MATERIAL_ITEM = 'metsamat';

/** The subset of the getinvoices (v2) list fields the app uses. Merit returns more. */
export interface InvoiceListItem {
	SIHId: string;
	InvoiceNo: string;
	DocumentDate: string;
	DueDate: string;
	CustomerName: string;
	CustomerRegNo: string | null;
	VatRegNo: string | null;
	TotalAmount: number;
	TaxAmount: number;
	TotalSum: number;
	CurrencyCode: string;
	Paid: boolean;
}

/** A getinvoice (v2) line. Only the fields the app relies on are named. */
export type InvoiceLine = Record<string, unknown> & {
	ArticleCode: string;
	Quantity: number;
	UOMName: string | null;
	AmountInclVat: number;
	VatAmount: number;
};

/**
 * Response of getinvoice (v2). Fields are kept loose so the details page can show
 * everything Merit returns; only the ones the app relies on are named.
 */
export interface InvoiceDetails {
	Header: Record<string, unknown> & {
		SIHId: string;
		InvoiceNo: string;
		DocumentDate: string;
		CustomerName: string;
		CustomerRegNo: string | null;
		CurrencyCode: string;
	};
	Lines: InvoiceLine[];
	Payments: Record<string, unknown>[] | null;
	Attachment: { Filename: string; FileContent: string } | null;
}
