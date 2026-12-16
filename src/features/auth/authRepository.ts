import { BASE_URL } from '../../config/env';
import { Employee } from '../../types/employee';
import { AppError, AppErrorCode } from '../../constants/errors';
import { getDeviceId } from '../../utils/deviceId';

// ---------------------------------------------------------------------------
// Interfaces
// ---------------------------------------------------------------------------

export interface LoginCredentials {
  employeeCode: string;
  password: string;
}

export interface LoginResult {
  employee: Employee;
  token: string;
  deviceId?: string;
}

export interface IAuthRepository {
  login(credentials: LoginCredentials): Promise<LoginResult>;
  //fetchEmployeeByToken(token: string): Promise<Employee>;
}

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

// BASE_URL is resolved from EXPO_PUBLIC_API_BASE_URL env variable.
// Configure it in .env.local (dev) or .env.production (prod).
// See src/config/env.ts for full details.
export { BASE_URL };


// ---------------------------------------------------------------------------
// API response shapes (as the backend sends them)
// ---------------------------------------------------------------------------

/** Shape returned by POST /api/auth/login */
interface LoginApiResponse {
  accessToken: string;
}

/**
 * Shape returned by GET /api/employees/me
 * Each office entry in the `offices` array has geofence data.
 * The backend may send either:
 *   - legacy:  { officeId: 3,       office: {...} }
 *   - new:     { officeId: [3, 4],  offices: [{...}, {...}] }
 * Both shapes are handled below.
 */
interface MeOfficeResponse {
  id: number | string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  timezone: string;
}

interface MeApiResponse {
  id: number | string;
  username: string;
  displayName: string;
  department?: string;
  /** Legacy single officeId OR new array of officeIds */
  officeId?: number | string | (number | string)[];
  shiftId?: number | string;
  enabled?: boolean;
  role?: string;
  email?: string;
  avatarUrl?: string;
  biometricEnabled?: boolean;
  /** Legacy single office */
  office?: MeOfficeResponse;
  /** New: multiple offices */
  offices?: MeOfficeResponse[];
}

// ---------------------------------------------------------------------------
// Helper: unified fetch wrapper with AppError normalisation
// ---------------------------------------------------------------------------

const LOGIN_PATH = '/api/auth/login';

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(options.headers as Record<string, string> | undefined),
      },
    });
  } catch {
    // Network failure (no connectivity, DNS, CORS, etc.)
    throw new AppError(AppErrorCode.NETWORK_ERROR);
  }

  // Login only: show the API's `detail` message exactly as returned
  if (!response.ok && path === LOGIN_PATH) {
    let detail: string | undefined;
    try {
      const body = await response.json();
      detail = body?.detail;
    } catch {
      // body wasn't JSON
    }

    const code =
      response.status === 409
        ? AppErrorCode.DEVICE_LOCKED
        : AppErrorCode.SERVER_ERROR;

    throw new AppError(code, detail);
  }

  // ---- All other endpoints (e.g. /api/employees/me) ----
  if (response.status === 401) {
    throw new AppError(AppErrorCode.SERVER_ERROR, 'Your session has expired. Please log in again.');
  }
  if (response.status === 403) {
    throw new AppError(AppErrorCode.FORBIDDEN);
  }
  if (response.status === 409) {
    throw new AppError(AppErrorCode.DEVICE_LOCKED);
  }
  if (!response.ok) {
    let serverMessage: string | undefined;
    try {
      const body = await response.json();
      serverMessage = body?.detail ?? body?.message ?? body?.error;
    } catch {
      // ignore JSON parse failure
    }
    throw new AppError(AppErrorCode.SERVER_ERROR, serverMessage);
  }

  if (response.status === 204 || response.status === 205) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

// ---------------------------------------------------------------------------
// Helper: map /api/employees/me response → domain Employee
// ---------------------------------------------------------------------------

function mapToEmployee(data: MeApiResponse): Employee {
  // -------------------------------------------------------------------------
  // Normalise officeId: backend may send a scalar (3) or an array ([3, 4])
  // -------------------------------------------------------------------------
  const rawOfficeIds = Array.isArray(data.officeId)
    ? data.officeId
    : data.officeId != null
      ? [data.officeId]
      : [];
  const assignedCenterIds = rawOfficeIds.map(String);

  // -------------------------------------------------------------------------
  // Normalise offices list: prefer `offices[]`, fall back to single `office`
  // -------------------------------------------------------------------------
  const rawOffices: MeOfficeResponse[] = Array.isArray(data.offices) && data.offices.length > 0
    ? data.offices
    : data.office
      ? [data.office]
      : [];

  const offices = rawOffices.map((o) => ({
    centerId: String(o.id),
    centerCode: String(o.id),
    centerName: o.name,
    latitude: o.latitude,
    longitude: o.longitude,
    geofenceRadiusMeters: o.radiusMeters,
    gpsAccuracyThresholdMeters: o.radiusMeters,
    timezone: o.timezone,
    isActive: true,
  }));

  return {
    id: String(data.id ?? ''),
    employeeCode: data.username ?? '',      // backend sends "username"
    name: data.displayName ?? '',           // backend sends "displayName"
    email: data.email ?? '',
    designation: data.department ?? '',     // backend sends "department"
    role: (data.role as Employee['role']) ?? 'EMPLOYEE',
    assignedCenterIds,
    defaultShiftId: data.shiftId != null ? String(data.shiftId) : '',
    biometricEnabled: true,
    avatarUrl: data.avatarUrl,
    // Array of all assigned offices — location validation checks all of them
    offices: offices.length > 0 ? offices : undefined,
  };
}

// ---------------------------------------------------------------------------
// Real HTTP auth repository
// ---------------------------------------------------------------------------

class HttpAuthRepository implements IAuthRepository {
  /**
   * POST /api/auth/login
   * Body: { "username": "<employeeCode>", "password": "<password>", "deviceId": "<id>" }
   *
   * deviceId rules:
   *  - Mobile (Android/iOS): a stable hardware-backed unique ID fetched via expo-application.
   *    The backend records this on first login and rejects subsequent logins from a
   *    different device (HTTP 409) until an admin resets the binding.
   *  - Web: empty string — backend skips device binding for web sessions.
   */
  async login({ employeeCode, password }: LoginCredentials): Promise<LoginResult> {
    // Resolve the device ID before hitting the network ('' on web)
    const deviceId = await getDeviceId();

    // Step 1: get the JWT token
    const raw = await apiFetch<LoginApiResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        username: employeeCode, // API contract: field name is "username"
        password,
        deviceId,              // '' for web, hardware ID for mobile
      }),
    });

    const token = raw.accessToken;
    if (!token) {
      throw new AppError(AppErrorCode.SERVER_ERROR, 'No token received from server.');
    }

    // Step 2: fetch employee profile using the token
    const meData = await apiFetch<MeApiResponse>('/api/employees/me', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const employee = mapToEmployee(meData);
    return { employee, token };
  }

  /**
   * GET /api/auth/me  (or /api/employees/me)
   * Sends the stored JWT as a Bearer token to restore the session on app boot.
   *
   * If your backend does not expose a /me endpoint, decode the JWT on the
   * client side using `jwt-decode` and reconstruct the Employee from its
   * claims instead (see the commented-out fallback below).
   */
  async fetchEmployeeByToken(token: string): Promise<Employee> {
    try {
      const data = await apiFetch<MeApiResponse>('/api/employees/me', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      return mapToEmployee(data);
    } catch (err) {
      // Any auth failure during session restore means the stored token is stale.
      if (err instanceof AppError && err.code === AppErrorCode.SERVER_ERROR) {
        throw new AppError(AppErrorCode.SESSION_EXPIRED);
      }
      throw err;
    }
  }
}

export const authRepository: IAuthRepository = new HttpAuthRepository();

