package handlers

import (
	"encoding/json"
	"net/http"
	"strconv"

	"workout-api/internal/auth"
)

type scheduleEntryWithExercise struct {
	ID         int64  `json:"id"`
	DayOfWeek  int    `json:"day_of_week"`
	ExerciseID int64  `json:"exercise_id"`
	Position   int    `json:"position"`
	Name       string `json:"name"`
	VideoURL   string `json:"video_url"`
}

func (h *Handlers) listSchedule(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())

	rows, err := h.db.Query(`
		SELECT se.id, se.day_of_week, se.exercise_id, se.position, e.name, e.video_url
		FROM schedule_entries se
		JOIN exercises e ON e.id = se.exercise_id
		WHERE se.user_id = ?
		ORDER BY se.day_of_week, se.position, se.id`, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list schedule")
		return
	}
	defer rows.Close()

	entries := []scheduleEntryWithExercise{}
	for rows.Next() {
		var e scheduleEntryWithExercise
		if err := rows.Scan(&e.ID, &e.DayOfWeek, &e.ExerciseID, &e.Position, &e.Name, &e.VideoURL); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to read schedule")
			return
		}
		entries = append(entries, e)
	}

	writeJSON(w, http.StatusOK, entries)
}

type scheduleEntryInput struct {
	DayOfWeek  int   `json:"day_of_week"`
	ExerciseID int64 `json:"exercise_id"`
	Position   int   `json:"position"`
}

func (h *Handlers) createScheduleEntry(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())

	var in scheduleEntryInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil || in.ExerciseID == 0 || in.DayOfWeek < 0 || in.DayOfWeek > 6 {
		writeError(w, http.StatusBadRequest, "day_of_week (0-6) and exercise_id are required")
		return
	}

	res, err := h.db.Exec(`INSERT INTO schedule_entries (user_id, day_of_week, exercise_id, position) VALUES (?, ?, ?, ?)`,
		userID, in.DayOfWeek, in.ExerciseID, in.Position)
	if err != nil {
		writeError(w, http.StatusBadRequest, "exercise not found")
		return
	}
	id, _ := res.LastInsertId()

	writeJSON(w, http.StatusCreated, map[string]int64{"id": id})
}

type updateScheduleEntryInput struct {
	Position int `json:"position"`
}

func (h *Handlers) updateScheduleEntry(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid schedule entry id")
		return
	}

	var in updateScheduleEntryInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	res, err := h.db.Exec(`UPDATE schedule_entries SET position = ? WHERE id = ? AND user_id = ?`, in.Position, id, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to update schedule entry")
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		writeError(w, http.StatusNotFound, "schedule entry not found")
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

func (h *Handlers) deleteScheduleEntry(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid schedule entry id")
		return
	}

	res, err := h.db.Exec(`DELETE FROM schedule_entries WHERE id = ? AND user_id = ?`, id, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to delete schedule entry")
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		writeError(w, http.StatusNotFound, "schedule entry not found")
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
