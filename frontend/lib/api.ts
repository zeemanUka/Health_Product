import { apiUrl } from "./env";


export type TokenGetter = () => Promise<string | null>;

export type CurrentUser = {
  clerk_user_id: string;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
  display_name: string | null;
  clinician_title: string | null;
  practice_name: string | null;
  email_sender_name: string | null;
  email_sender_email: string | null;
  transforms_enabled: boolean;
  patient_email_enabled: boolean;
  subscription_status: string | null;
  subscription_active: boolean;
  subscription_plan_name: string | null;
  subscription_activated_at: string | null;
};

export type SubscriptionResponse = {
  status: "inactive" | "active" | "suspended";
  is_active: boolean;
  plan_name: string | null;
  activated_at: string | null;
  placeholder_mode: boolean;
};

export type EmailSettings = {
  sender_name: string | null;
  sender_email: string | null;
  effective_sender_name: string | null;
  effective_sender_email: string | null;
  can_send_email: boolean;
};

export type ProfileSettings = {
  display_name: string | null;
  clinician_title: string | null;
  practice_name: string | null;
};

export type ProfileSettingsUpdatePayload = {
  display_name?: string | null;
  clinician_title?: string | null;
  practice_name?: string | null;
};

export type OperationalSettings = {
  transforms_enabled: boolean;
  patient_email_enabled: boolean;
};

export type OperationalSettingsUpdatePayload = {
  transforms_enabled?: boolean;
  patient_email_enabled?: boolean;
};

export type Patient = {
  id: string;
  name: string;
  email: string | null;
  tag_names: string[];
  last_visit_at: string | null;
  created_at: string;
  updated_at: string;
};

export type PatientListResponse = {
  items: Patient[];
  total: number;
  page: number;
  page_size: number;
};

export type PatientCreatePayload = {
  name: string;
  email?: string | null;
  tag_names: string[];
};

export type PatientUpdatePayload = {
  name?: string;
  email?: string | null;
  tag_names?: string[];
};

export type TagListResponse = {
  items: string[];
};

export type Visit = {
  id: string;
  patient_id: string;
  date_of_visit: string;
  raw_notes: string;
  structured_data: Record<string, unknown> | null;
  patient_summary: string | null;
  next_steps: string | null;
  email_subject: string | null;
  email_body: string | null;
  transform_status: "pending" | "completed" | "failed";
  transformed_at: string | null;
  email_status: "draft" | "sent" | "failed";
  email_provider_message_id: string | null;
  email_sent_at: string | null;
  created_at: string;
  updated_at: string;
};

export type VisitListResponse = {
  items: Visit[];
};

export type VisitCreatePayload = {
  date_of_visit: string;
  raw_notes: string;
};

export type VisitUpdatePayload = {
  date_of_visit?: string;
  raw_notes?: string;
  email_subject?: string | null;
  email_body?: string | null;
};

export type VisitEmailDeliveryResponse = {
  visit: Visit;
  recipient_email: string;
  sender_name: string | null;
  sender_email: string;
  provider_message_id: string;
};

export type PlaceholderSubscriptionActivatePayload = {
  cardholder_name: string;
  card_number: string;
  expiry_month: number;
  expiry_year: number;
  cvc: string;
  agreed_to_placeholder_terms: boolean;
};

export type EmailSettingsUpdatePayload = {
  sender_name?: string | null;
  sender_email?: string | null;
};

export type PatientListParams = {
  q?: string;
  tag?: string;
  dateFrom?: string;
  dateTo?: string;
  sort?: "last_visit_desc" | "last_visit_asc" | "name_asc" | "name_desc";
  page?: number;
  pageSize?: number;
};

export class ApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
  }
}


function buildUrl(path: string, params?: URLSearchParams | Record<string, string>) {
  const requestUrl = new URL(path, `${apiUrl}/`);

  if (!params) {
    return requestUrl.toString();
  }

  if (params instanceof URLSearchParams) {
    requestUrl.search = params.toString();
    return requestUrl.toString();
  }

  Object.entries(params).forEach(([key, value]) => {
    requestUrl.searchParams.set(key, value);
  });
  return requestUrl.toString();
}


async function authedRequest<T>(
  getToken: TokenGetter,
  path: string,
  init?: RequestInit,
  params?: URLSearchParams | Record<string, string>,
): Promise<T> {
  const token = await getToken();

  if (!token) {
    throw new ApiError("Authentication token is unavailable", 401);
  }

  const response = await fetch(buildUrl(path, params), {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    let message = "Request failed";

    try {
      const payload = (await response.json()) as { detail?: string };
      if (payload.detail) {
        message = payload.detail;
      }
    } catch {
      message = response.statusText || message;
    }

    throw new ApiError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}


export async function fetchCurrentUser(getToken: TokenGetter) {
  return authedRequest<CurrentUser>(getToken, "/api/auth/me");
}


export async function fetchSubscription(getToken: TokenGetter) {
  return authedRequest<SubscriptionResponse>(getToken, "/api/subscription");
}


export async function activateSubscription(
  getToken: TokenGetter,
  payload: PlaceholderSubscriptionActivatePayload,
) {
  return authedRequest<SubscriptionResponse>(getToken, "/api/subscription/activate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}


export async function cancelSubscription(getToken: TokenGetter) {
  return authedRequest<SubscriptionResponse>(getToken, "/api/subscription/cancel", {
    method: "POST",
  });
}


export async function fetchEmailSettings(getToken: TokenGetter) {
  return authedRequest<EmailSettings>(getToken, "/api/settings/email");
}


export async function fetchProfileSettings(getToken: TokenGetter) {
  return authedRequest<ProfileSettings>(getToken, "/api/settings/profile");
}


export async function updateProfileSettings(
  getToken: TokenGetter,
  payload: ProfileSettingsUpdatePayload,
) {
  return authedRequest<ProfileSettings>(getToken, "/api/settings/profile", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}


export async function fetchOperationalSettings(getToken: TokenGetter) {
  return authedRequest<OperationalSettings>(getToken, "/api/settings/operations");
}


export async function updateOperationalSettings(
  getToken: TokenGetter,
  payload: OperationalSettingsUpdatePayload,
) {
  return authedRequest<OperationalSettings>(getToken, "/api/settings/operations", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}


export async function updateEmailSettings(
  getToken: TokenGetter,
  payload: EmailSettingsUpdatePayload,
) {
  return authedRequest<EmailSettings>(getToken, "/api/settings/email", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}


export async function fetchPatients(
  getToken: TokenGetter,
  params?: PatientListParams,
) {
  const search = new URLSearchParams();

  if (params?.q) {
    search.set("q", params.q);
  }
  if (params?.tag) {
    search.append("tag", params.tag);
  }
  if (params?.dateFrom) {
    search.set("from", params.dateFrom);
  }
  if (params?.dateTo) {
    search.set("to", params.dateTo);
  }
  if (params?.sort) {
    search.set("sort", params.sort);
  }
  if (params?.page) {
    search.set("page", String(params.page));
  }
  if (params?.pageSize) {
    search.set("page_size", String(params.pageSize));
  }

  return authedRequest<PatientListResponse>(getToken, "/api/patients", undefined, search);
}


export async function createPatient(
  getToken: TokenGetter,
  payload: PatientCreatePayload,
) {
  return authedRequest<Patient>(getToken, "/api/patients", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}


export async function updatePatient(
  getToken: TokenGetter,
  patientId: string,
  payload: PatientUpdatePayload,
) {
  return authedRequest<Patient>(getToken, `/api/patients/${patientId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}


export async function fetchTags(getToken: TokenGetter) {
  return authedRequest<TagListResponse>(getToken, "/api/tags");
}


export async function fetchPatientVisits(getToken: TokenGetter, patientId: string) {
  return authedRequest<VisitListResponse>(
    getToken,
    `/api/patients/${patientId}/visits`,
  );
}


export async function createPatientVisit(
  getToken: TokenGetter,
  patientId: string,
  payload: VisitCreatePayload,
) {
  return authedRequest<Visit>(
    getToken,
    `/api/patients/${patientId}/visits`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}


export async function fetchVisit(getToken: TokenGetter, visitId: string) {
  return authedRequest<Visit>(getToken, `/api/visits/${visitId}`);
}


export async function updateVisit(
  getToken: TokenGetter,
  visitId: string,
  payload: VisitUpdatePayload,
) {
  return authedRequest<Visit>(getToken, `/api/visits/${visitId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}


export async function transformVisit(getToken: TokenGetter, visitId: string) {
  return authedRequest<Visit>(getToken, `/api/visits/${visitId}/transform`, {
    method: "POST",
  });
}


export async function sendVisitEmail(getToken: TokenGetter, visitId: string) {
  return authedRequest<VisitEmailDeliveryResponse>(
    getToken,
    `/api/visits/${visitId}/send-email`,
    {
      method: "POST",
    },
  );
}
