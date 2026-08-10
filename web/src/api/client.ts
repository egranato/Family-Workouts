import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export interface WorkoutSession {
  id: number;
  user_id: number;
  performed_at: string;
  notes: string;
  created_at: string;
}

export interface CurrentUser {
  id: number;
  username: string;
  display_name: string;
  is_admin: boolean;
}

export interface UserSummary {
  id: number;
  username: string;
  display_name: string;
  is_admin: boolean;
  created_at: string;
}

export interface CreatedUser {
  id: number;
  username: string;
  password: string;
}

export async function login(username: string, password: string) {
  const { data } = await api.post<{ token: string }>('/auth/login', { username, password });
  localStorage.setItem('token', data.token);
  return data.token;
}

export async function getMe() {
  const { data } = await api.get<CurrentUser>('/me');
  return data;
}

export async function updateProfile(displayName: string, username: string) {
  const { data } = await api.patch<{ display_name: string; username: string }>('/me', {
    display_name: displayName,
    username,
  });
  return data;
}

export async function changePassword(currentPassword: string, newPassword: string) {
  await api.put('/me/password', { current_password: currentPassword, new_password: newPassword });
}

export async function listUsers() {
  const { data } = await api.get<UserSummary[]>('/admin/users');
  return data;
}

export async function createUser(username: string, isAdmin = false, displayName = '') {
  const { data } = await api.post<CreatedUser>('/admin/users', {
    username,
    display_name: displayName,
    is_admin: isAdmin,
  });
  return data;
}

export async function listSessions() {
  const { data } = await api.get<WorkoutSession[]>('/sessions');
  return data;
}

export interface ProgressEntry {
  exercise_id: number | null;
  exercise_name: string;
  exercise_type: ExerciseType;
  performed_at: string;
  reps: number;
  weight: number;
  sets: number;
  duration_seconds: number;
  distance: number;
  avg_heart_rate: number;
}

export async function listProgress() {
  const { data } = await api.get<ProgressEntry[]>('/progress');
  return data;
}

export interface ActivitySession {
  user_id: number;
  username: string;
  display_name: string;
  logged: boolean;
  performed_at: string;
  notes: string;
  exercises: string[];
}

export async function getTodayActivity(date: string) {
  const { data } = await api.get<ActivitySession[]>('/activity/today', { params: { date } });
  return data;
}

export async function listRecentActivity(limit = 20) {
  const { data } = await api.get<ActivitySession[]>('/activity/recent', { params: { limit } });
  return data;
}

export interface ActivityProgressEntry extends ProgressEntry {
  user_id: number;
  username: string;
  display_name: string;
}

export async function listActivityProgress() {
  const { data } = await api.get<ActivityProgressEntry[]>('/activity/progress');
  return data;
}

export async function createSession(performedAt: string, notes: string) {
  const { data } = await api.post<{ id: number }>('/sessions', { performed_at: performedAt, notes });
  return data.id;
}

export async function updateSession(id: number, performedAt: string, notes: string) {
  await api.put(`/sessions/${id}`, { performed_at: performedAt, notes });
}

export async function deleteSession(id: number) {
  await api.delete(`/sessions/${id}`);
}

export interface Set {
  id: number;
  session_exercise_id: number;
  set_number: number;
  reps: number;
  weight: number;
  duration_seconds: number;
  distance: number;
  avg_heart_rate: number;
  created_at: string;
}

export type ExerciseType = 'strength' | 'cardio' | 'stretch';

export interface SessionExercise {
  id: number;
  session_id: number;
  exercise_id: number | null;
  name: string;
  position: number;
  video_url: string;
  exercise_type: ExerciseType;
  sets: Set[];
}

export interface SessionDetail {
  session: WorkoutSession;
  exercises: SessionExercise[];
}

export async function getSession(id: number) {
  const { data } = await api.get<SessionDetail>(`/sessions/${id}`);
  return data;
}

export async function addSessionExercise(sessionId: number, exerciseId: number, position = 0) {
  const { data } = await api.post<{ id: number }>(`/sessions/${sessionId}/exercises`, {
    exercise_id: exerciseId,
    position,
  });
  return data.id;
}

export async function deleteSessionExercise(id: number) {
  await api.delete(`/session-exercises/${id}`);
}

export interface SetInput {
  reps?: number;
  weight?: number;
  durationSeconds?: number;
  distance?: number;
  avgHeartRate?: number;
}

export async function addSet(sessionExerciseId: number, setNumber: number, values: SetInput) {
  const { data } = await api.post<{ id: number }>(`/session-exercises/${sessionExerciseId}/sets`, {
    set_number: setNumber,
    reps: values.reps ?? 0,
    weight: values.weight ?? 0,
    duration_seconds: values.durationSeconds ?? 0,
    distance: values.distance ?? 0,
    avg_heart_rate: values.avgHeartRate ?? 0,
  });
  return data.id;
}

export async function deleteSet(id: number) {
  await api.delete(`/sets/${id}`);
}

export interface Exercise {
  id: number;
  name: string;
  video_url: string;
  exercise_type: ExerciseType;
  created_at: string;
}

export async function listExercises() {
  const { data } = await api.get<Exercise[]>('/exercises');
  return data;
}

export async function createExercise(name: string, videoUrl: string, exerciseType: ExerciseType) {
  const { data } = await api.post<{ id: number }>('/exercises', { name, video_url: videoUrl, exercise_type: exerciseType });
  return data.id;
}

export async function updateExercise(id: number, name: string, videoUrl: string, exerciseType: ExerciseType) {
  await api.patch(`/exercises/${id}`, { name, video_url: videoUrl, exercise_type: exerciseType });
}

export interface SleepEntry {
  id: number;
  user_id: number;
  performed_at: string;
  hours: number;
  quality: number;
  note: string;
  created_at: string;
}

export async function listSleep() {
  const { data } = await api.get<SleepEntry[]>('/sleep');
  return data;
}

export async function upsertSleep(performedAt: string, hours: number, quality: number, note: string) {
  const { data } = await api.post<{ id: number }>('/sleep', { performed_at: performedAt, hours, quality, note });
  return data.id;
}

export async function deleteSleep(id: number) {
  await api.delete(`/sleep/${id}`);
}

export type PainImpact = 'noticeable' | 'modified_activity' | 'stopped_activity';

export interface PainEntry {
  id: number;
  user_id: number;
  performed_at: string;
  location: string;
  severity: number;
  impact: PainImpact;
  note: string;
  created_at: string;
}

export async function listPain() {
  const { data } = await api.get<PainEntry[]>('/pain');
  return data;
}

export async function createPain(performedAt: string, location: string, severity: number, impact: PainImpact, note: string) {
  const { data } = await api.post<{ id: number }>('/pain', { performed_at: performedAt, location, severity, impact, note });
  return data.id;
}

export async function deletePain(id: number) {
  await api.delete(`/pain/${id}`);
}

export async function deleteExercise(id: number) {
  await api.delete(`/exercises/${id}`);
}

export interface ScheduleEntry {
  id: number;
  day_of_week: number;
  exercise_id: number;
  position: number;
  name: string;
  video_url: string;
}

export async function listSchedule() {
  const { data } = await api.get<ScheduleEntry[]>('/schedule');
  return data;
}

export async function createScheduleEntry(dayOfWeek: number, exerciseId: number, position = 0) {
  const { data } = await api.post<{ id: number }>('/schedule', {
    day_of_week: dayOfWeek,
    exercise_id: exerciseId,
    position,
  });
  return data.id;
}

export async function updateScheduleEntryPosition(id: number, position: number) {
  await api.patch(`/schedule/${id}`, { position });
}

export async function deleteScheduleEntry(id: number) {
  await api.delete(`/schedule/${id}`);
}
