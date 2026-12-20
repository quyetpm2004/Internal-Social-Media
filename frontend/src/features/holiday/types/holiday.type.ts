export type Holiday = {
  id: number;
  date: string;
  name: string;
};

export type HolidayYear = {
  year: number;
  items: Holiday[];
};

export type CreateHolidayPayload = {
  from: string;
  to?: string;
  name: string;
};

export type CreateHolidayResult = {
  created: number;
  skipped: number;
};
