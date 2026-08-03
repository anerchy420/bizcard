export type ContactTagDto = {
  tag: { id: string; name: string; color: string | null };
};

export type CompanyDto = {
  id: string;
  name: string;
  domain: string | null;
};

export type ContactDto = {
  id: string;
  lastName: string | null;
  firstName: string | null;
  department: string | null;
  title: string | null;
  phone: string | null;
  mobilePhone: string | null;
  email: string | null;
  address: string | null;
  cardImageUrl: string | null;
  memo: string | null;
  createdAt: string;
  updatedAt: string;
  company: CompanyDto | null;
  tags: ContactTagDto[];
  nextActionDate: string | null;
  nextActionNote: string | null;
};

export type ContactListResponse = {
  items: ContactDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};
