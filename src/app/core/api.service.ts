import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
  Client,
  CommentEntry,
  Department,
  NotificationItem,
  ReportOverview,
  TaskDetailResponse,
  TaskItem,
  User,
  WorkloadSnapshot,
} from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  // Reports & Dashboard
  getReportOverview(): Promise<ReportOverview> {
    return firstValueFrom(this.http.get<ReportOverview>('/api/reports/overview'));
  }

  // Departments
  async getDepartments(): Promise<Department[]> {
    const res = await firstValueFrom(this.http.get<{ departments: Department[] }>('/api/departments'));
    return res.departments;
  }

  createDepartment(payload: { code: string; nameAr: string; nameEn: string; color: string; leaderId?: number | null }) {
    return firstValueFrom(this.http.post<{ department: Department }>('/api/departments', payload));
  }

  updateDepartment(id: number, payload: { code?: string; nameAr?: string; nameEn?: string; color?: string; leaderId?: number | null }) {
    return firstValueFrom(this.http.patch<{ department: Department }>(`/api/departments/${id}`, payload));
  }

  deleteDepartment(id: number) {
    return firstValueFrom(this.http.delete<{ ok: boolean; deletedId: number }>(`/api/departments/${id}`));
  }

  // Users (with live workload metrics)
  async getUsers(departmentId?: number | null): Promise<User[]> {
    let params = new HttpParams();
    if (departmentId) params = params.set('departmentId', String(departmentId));
    const res = await firstValueFrom(this.http.get<{ users: User[] }>('/api/users', { params }));
    return res.users;
  }

  createUser(payload: {
    name: string;
    email: string;
    password?: string;
    role: string;
    departmentId?: number | null;
    dailyCapacityPoints: number;
    titleAr?: string;
    titleEn?: string;
  }) {
    return firstValueFrom(this.http.post<{ user: User }>('/api/users', payload));
  }

  updateUser(id: number, payload: Record<string, unknown>) {
    return firstValueFrom(this.http.patch<{ user: User }>(`/api/users/${id}`, payload));
  }

  deleteUser(id: number) {
    return firstValueFrom(this.http.delete<{ ok: boolean; deletedId: number; mode: string }>(`/api/users/${id}`));
  }

  // Clients & Campaigns
  async getClients(): Promise<Client[]> {
    const res = await firstValueFrom(this.http.get<{ clients: Client[] }>('/api/clients'));
    return res.clients;
  }

  createClient(payload: {
    name: string;
    industry: string;
    brandKitUrl: string;
    accountManagerId?: number | null;
    notes?: string;
  }) {
    return firstValueFrom(this.http.post<{ client: Client }>('/api/clients', payload));
  }

  createCampaign(clientId: number, payload: { title: string; startDate: string; endDate: string }) {
    return firstValueFrom(this.http.post(`/api/clients/${clientId}/campaigns`, payload));
  }

  // Tasks
  async getTasks(filters: Record<string, string | number | boolean | null | undefined> = {}): Promise<TaskItem[]> {
    let params = new HttpParams();
    for (const [key, val] of Object.entries(filters)) {
      if (val !== undefined && val !== null && val !== '') {
        params = params.set(key, String(val));
      }
    }
    const res = await firstValueFrom(this.http.get<{ tasks: TaskItem[] }>('/api/tasks', { params }));
    return res.tasks;
  }

  getTaskDetail(id: number): Promise<TaskDetailResponse> {
    return firstValueFrom(this.http.get<TaskDetailResponse>(`/api/tasks/${id}`));
  }

  createTask(payload: Record<string, unknown>) {
    return firstValueFrom(this.http.post<{ task: TaskItem }>('/api/tasks', payload));
  }

  updateTask(id: number, payload: Record<string, unknown>) {
    return firstValueFrom(this.http.patch<{ task: TaskItem }>(`/api/tasks/${id}`, payload));
  }

  transitionTask(
    id: number,
    payload: {
      action: 'start' | 'submit_internal_review' | 'approve_internal' | 'request_revision' | 'approve_final';
      deliverableUrl?: string;
      notes?: string;
      reasonType?: string;
      checklist?: string[];
    }
  ) {
    return firstValueFrom(this.http.post<{ task: TaskItem }>(`/api/tasks/${id}/transition`, payload));
  }

  addComment(taskId: number, body: string) {
    return firstValueFrom(this.http.post<{ comment: CommentEntry }>(`/api/tasks/${taskId}/comments`, { body }));
  }

  // Workload
  getWorkload(options?: { departmentId?: number | null; all?: boolean }): Promise<WorkloadSnapshot> {
    let params = new HttpParams();
    if (options?.departmentId) params = params.set('departmentId', String(options.departmentId));
    if (options?.all) params = params.set('all', 'true');
    return firstValueFrom(this.http.get<WorkloadSnapshot>('/api/workload', { params }));
  }

  // Notifications
  getNotifications(): Promise<{ unreadCount: number; notifications: NotificationItem[] }> {
    return firstValueFrom(this.http.get<{ unreadCount: number; notifications: NotificationItem[] }>('/api/notifications'));
  }

  markNotificationRead(id: number) {
    return firstValueFrom(this.http.patch(`/api/notifications/${id}/read`, {}));
  }

  markAllNotificationsRead() {
    return firstValueFrom(this.http.patch('/api/notifications/read-all', {}));
  }

  runSlaScan() {
    return firstValueFrom(this.http.post<{ ok: boolean; scanned: number }>('/api/notifications/scan-sla', {}));
  }
}
