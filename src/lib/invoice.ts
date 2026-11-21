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

/**
 * Response of getinvoice (v2). Fields are kept loose so the details page can show
 * everything Merit returns; only the ones the app relies on are named.
 */
export interface InvoiceDetails {
	Header: Record<string, unknown> & { SIHId: string; InvoiceNo: string; CustomerName: string };
	Lines: Record<string, unknown>[];
	Payments: Record<string, unknown>[] | null;
	Attachment: { Filename: string; FileContent: string } | null;
}
