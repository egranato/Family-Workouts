package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"

	"workout-api/internal/auth"
)

type Handlers struct {
	db   *sql.DB
	auth *auth.Service
}

func New(db *sql.DB, authSvc *auth.Service) *Handlers {
	return &Handlers{db: db, auth: authSvc}
}

func (h *Handlers) Register(mux *http.ServeMux) {
	mux.HandleFunc("GET /healthz", h.health)
	mux.HandleFunc("POST /auth/login", h.login)

	mux.Handle("POST /admin/users", h.auth.RequireAuth(auth.RequireAdmin(http.HandlerFunc(h.createUser))))
	mux.Handle("GET /admin/users", h.auth.RequireAuth(auth.RequireAdmin(http.HandlerFunc(h.listUsers))))

	mux.Handle("GET /me", h.auth.RequireAuth(http.HandlerFunc(h.getMe)))
	mux.Handle("PATCH /me", h.auth.RequireAuth(http.HandlerFunc(h.updateProfile)))
	mux.Handle("PUT /me/password", h.auth.RequireAuth(http.HandlerFunc(h.changePassword)))

	mux.Handle("GET /progress", h.auth.RequireAuth(http.HandlerFunc(h.listProgress)))

	mux.Handle("GET /sleep", h.auth.RequireAuth(http.HandlerFunc(h.listSleep)))
	mux.Handle("POST /sleep", h.auth.RequireAuth(http.HandlerFunc(h.upsertSleep)))
	mux.Handle("DELETE /sleep/{id}", h.auth.RequireAuth(http.HandlerFunc(h.deleteSleep)))

	mux.Handle("GET /pain", h.auth.RequireAuth(http.HandlerFunc(h.listPain)))
	mux.Handle("POST /pain", h.auth.RequireAuth(http.HandlerFunc(h.createPain)))
	mux.Handle("DELETE /pain/{id}", h.auth.RequireAuth(http.HandlerFunc(h.deletePain)))

	mux.Handle("GET /activity/today", h.auth.RequireAuth(http.HandlerFunc(h.listTodayActivity)))
	mux.Handle("GET /activity/recent", h.auth.RequireAuth(http.HandlerFunc(h.listRecentActivity)))
	mux.Handle("GET /activity/progress", h.auth.RequireAuth(http.HandlerFunc(h.listActivityProgress)))

	mux.Handle("GET /sessions", h.auth.RequireAuth(http.HandlerFunc(h.listSessions)))
	mux.Handle("POST /sessions", h.auth.RequireAuth(http.HandlerFunc(h.createSession)))
	mux.Handle("GET /sessions/{id}", h.auth.RequireAuth(http.HandlerFunc(h.getSession)))
	mux.Handle("PUT /sessions/{id}", h.auth.RequireAuth(http.HandlerFunc(h.updateSession)))
	mux.Handle("DELETE /sessions/{id}", h.auth.RequireAuth(http.HandlerFunc(h.deleteSession)))

	mux.Handle("POST /sessions/{id}/exercises", h.auth.RequireAuth(http.HandlerFunc(h.addExercise)))
	mux.Handle("DELETE /session-exercises/{id}", h.auth.RequireAuth(http.HandlerFunc(h.deleteSessionExercise)))

	mux.Handle("POST /session-exercises/{id}/sets", h.auth.RequireAuth(http.HandlerFunc(h.addSet)))
	mux.Handle("DELETE /sets/{id}", h.auth.RequireAuth(http.HandlerFunc(h.deleteSet)))

	mux.Handle("GET /exercises", h.auth.RequireAuth(http.HandlerFunc(h.listExercises)))
	mux.Handle("POST /exercises", h.auth.RequireAuth(http.HandlerFunc(h.createExercise)))
	mux.Handle("PATCH /exercises/{id}", h.auth.RequireAuth(http.HandlerFunc(h.updateLibraryExercise)))
	mux.Handle("DELETE /exercises/{id}", h.auth.RequireAuth(http.HandlerFunc(h.deleteLibraryExercise)))

	mux.Handle("GET /schedule", h.auth.RequireAuth(http.HandlerFunc(h.listSchedule)))
	mux.Handle("POST /schedule", h.auth.RequireAuth(http.HandlerFunc(h.createScheduleEntry)))
	mux.Handle("PATCH /schedule/{id}", h.auth.RequireAuth(http.HandlerFunc(h.updateScheduleEntry)))
	mux.Handle("DELETE /schedule/{id}", h.auth.RequireAuth(http.HandlerFunc(h.deleteScheduleEntry)))
}

func (h *Handlers) health(w http.ResponseWriter, r *http.Request) {
	w.WriteHeader(http.StatusOK)
	w.Write([]byte("ok"))
}

func writeJSON(w http.ResponseWriter, status int, v interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}
