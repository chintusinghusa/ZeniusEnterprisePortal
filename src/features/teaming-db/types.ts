export type TeamingPartner = {
  id: string;
  name: string;
  focusArea: string | null;
  socioStatus: string | null;
  region: string | null;
  notes: string | null;
  createdAt: string | null;
};

export type TeamingPartnerInput = {
  name: string;
  focusArea?: string;
  socioStatus?: string;
  region?: string;
  notes?: string;
};

export type TeamingPursuit = {
  id: string;
  title: string;
  customerName: string | null;
  stage: string;
  dueDate: string | null;
  createdAt: string | null;
};

export type TeamingPursuitInput = {
  title: string;
  customerName?: string;
  stage?: string;
  dueDate?: string;
};
