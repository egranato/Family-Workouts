package handlers

import (
	"encoding/json"
	"net/http"
	"strconv"

	"workout-api/internal/auth"
	"workout-api/internal/models"
)

func (h *Handlers) listPain(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())

	rows, err := h.db.Query(`SELECT id, user_id, performed_at, location, severity, impact, note, created_at FROM pain_entries WHERE user_id = ? ORDER BY performed_at DESC, id DESC`, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list pain entries")
		return
	}
	defer rows.Close()

	entries := []models.PainEntry{}
	for rows.Next() {
		var e models.PainEntry
		if err := rows.Scan(&e.ID, &e.UserID, &e.PerformedAt, &e.Location, &e.Severity, &e.Impact, &e.Note, &e.CreatedAt); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to read pain entries")
			return
		}
		entries = append(entries, e)
	}

	writeJSON(w, http.StatusOK, entries)
}

type painInput struct {
	PerformedAt string `json:"performed_at"`
	Location    string `json:"location"`
	Severity    int    `json:"severity"`
	Impact      string `json:"impact"`
	Note        string `json:"note"`
}

func normalizePainImpact(impact string) string {
	if impact == "modified_activity" || impact == "stopped_activity" {
		return impact
	}
	return "noticeable"
}

// createPain always inserts a new row — unlike sleep, pain can have any
// number of independent entries per day (different locations, different
// severities), so there's no per-day upsert here.
func (h *Handlers) createPain(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())

	var in painInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil || in.PerformedAt == "" || in.Location == "" {
		writeError(w, http.StatusBadRequest, "performed_at and location are required")
		return
	}

	res, err := h.db.Exec(
		`INSERT INTO pain_entries (user_id, performed_at, location, severity, impact, note) VALUES (?, ?, ?, ?, ?, ?)`,
		userID, in.PerformedAt, in.Location, in.Severity, normalizePainImpact(in.Impact), in.Note,
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to add pain entry")
		return
	}
	id, _ := res.LastInsertId()

	writeJSON(w, http.StatusCreated, map[string]int64{"id": id})
}

func (h *Handlers) deletePain(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid pain entry id")
		return
	}

	res, err := h.db.Exec(`DELETE FROM pain_entries WHERE id = ? AND user_id = ?`, id, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to delete pain entry")
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		writeError(w, http.StatusNotFound, "pain entry not found")
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
