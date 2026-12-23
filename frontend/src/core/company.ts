/**
 * The company's public details, in one place. An empty one is simply not shown:
 * fill it in here and it appears on the site and in what search engines read.
 */
type CompanyDetails = {
  email: string;
  phone?: string;
  address?: string;
  licenceNumber?: string;
  social: { instagram?: string; facebook?: string; linkedin?: string; twitter?: string };
};

export const COMPANY: CompanyDetails = {
  email: "support@mydubaibroker.com",
  social: {},
};
