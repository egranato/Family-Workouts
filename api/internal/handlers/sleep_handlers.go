package handlers

import (
	"encoding/json"
	"net/http"
	"strconv"

	"workout-api/internal/auth"
	"workout-api/internal/models"
)

func (h *Handlers) listSleep(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())

	rows, err := h.db.Query(`SELECT id, user_id, performed_at, hours, quality, note, created_at FROM sleep_entries WHERE user_id = ? ORDER BY performed_at DESC`, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list sleep entries")
		return
	}
	defer rows.Close()

	entries := []models.SleepEntry{}
	for rows.Next() {
		var e models.SleepEntry
		if err := rows.Scan(&e.ID, &e.UserID, &e.PerformedAt, &e.Hours, &e.Quality, &e.Note, &e.CreatedAt); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to read sleep entries")
			return
		}
		entries = append(entries, e)
	}

	writeJSON(w, http.StatusOK, entries)
}

type sleepInput struct {
	PerformedAt string  `json:"performed_at"`
	Hours       float64 `json:"hours"`
	Quality     int     `json:"quality"`
	Note        string  `json:"note"`
}

// upsertSleep logs today's (or any given day's) sleep, overwriting whatever
// was already logged for that day rather than creating a duplicate — there's
// only one night's sleep per day, so re-saving is always an edit.
func (h *Handlers) upsertSleep(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())

	var in sleepInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil || in.PerformedAt == "" {
		writeError(w, http.StatusBadRequest, "performed_at is required")
		return
	}

	_, err := h.db.Exec(`
		INSERT INTO sleep_entries (user_id, performed_at, hours, quality, note) VALUES (?, ?, ?, ?, ?)
		ON CONFLICT(user_id, performed_at) DO UPDATE SET hours = excluded.hours, quality = excluded.quality, note = excluded.note`,
		userID, in.PerformedAt, in.Hours, in.Quality, in.Note,
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to save sleep entry")
		return
	}

	var id int64
	if err := h.db.QueryRow(`SELECT id FROM sleep_entries WHERE user_id = ? AND performed_at = ?`, userID, in.PerformedAt).Scan(&id); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to save sleep entry")
		return
	}

	writeJSON(w, http.StatusOK, map[string]int64{"id": id})
}

func (h *Handlers) deleteSleep(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid sleep entry id")
		return
	}

	res, err := h.db.Exec(`DELETE FROM sleep_entries WHERE id = ? AND user_id = ?`, id, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to delete sleep entry")
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		writeError(w, http.StatusNotFound, "sleep entry not found")
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
