import { apiFetch } from "@/services/apiClient";

export type NotificationItem = {
  id: number;
  type: string;
  title: string;
  message: string;
  link: string | null;
  read: boolean;
  logDate: string | null;
  dailyLogId: number | null;
  createdAt: string;
};

export type NotificationListResponse = {
  unreadCount: number;
  items: NotificationItem[];
};

export const notificationService = {
  list: (limit = 20) =>
    apiFetch<NotificationListResponse>(`/api/notifications?limit=${limit}`),

  markAllRead: () =>
    apiFetch<{ ok: boolean }>("/api/notifications/read-all", { method: "POST" }),
};
