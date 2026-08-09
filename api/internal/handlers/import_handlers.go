package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"

	"workout-api/internal/auth"
)

// This handler is a temporary one-off tool for importing historical cardio
// data (e.g. from a Google/Fitbit Takeout export) into the calling admin's
// own account. Remove it (and its route registration) once the import is
// done.

type cardioImportEntry struct {
	Date            string  `json:"date"`
	Exercise        string  `json:"exercise"`
	DurationSeconds int     `json:"duration_seconds"`
	Distance        float64 `json:"distance"`
	AvgHeartRate    int     `json:"avg_heart_rate"`
}

type cardioImportInput struct {
	Entries []cardioImportEntry `json:"entries"`
}

func (h *Handlers) importCardioHistory(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())

	var in cardioImportInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	imported, skipped := 0, 0
	for _, e := range in.Entries {
		if e.Date == "" || e.Exercise == "" {
			writeError(w, http.StatusBadRequest, "date and exercise are required on every entry")
			return
		}

		var exerciseID int64
		err := h.db.QueryRow(`SELECT id FROM exercises WHERE name = ? AND exercise_type = 'cardio'`, e.Exercise).Scan(&exerciseID)
		if err == sql.ErrNoRows {
			writeError(w, http.StatusBadRequest, "no cardio exercise named "+e.Exercise)
			return
		} else if err != nil {
			writeError(w, http.StatusInternalServerError, "failed to look up exercise")
			return
		}

		var dupeID int64
		err = h.db.QueryRow(`
			SELECT s.id FROM sets s
			JOIN session_exercises se ON se.id = s.session_exercise_id
			JOIN workout_sessions ws ON ws.id = se.session_id
			WHERE ws.user_id = ? AND ws.performed_at = ? AND se.exercise_id = ?
			  AND s.duration_seconds = ? AND s.distance = ?
			LIMIT 1`, userID, e.Date, exerciseID, e.DurationSeconds, e.Distance).Scan(&dupeID)
		if err == nil {
			skipped++
			continue
		} else if err != sql.ErrNoRows {
			writeError(w, http.StatusInternalServerError, "failed to check for duplicate")
			return
		}

		var sessionID int64
		err = h.db.QueryRow(`SELECT id FROM workout_sessions WHERE user_id = ? AND performed_at = ?`, userID, e.Date).Scan(&sessionID)
		if err == sql.ErrNoRows {
			res, err := h.db.Exec(`INSERT INTO workout_sessions (user_id, performed_at, notes) VALUES (?, ?, '')`, userID, e.Date)
			if err != nil {
				writeError(w, http.StatusInternalServerError, "failed to create session")
				return
			}
			sessionID, _ = res.LastInsertId()
		} else if err != nil {
			writeError(w, http.StatusInternalServerError, "failed to look up session")
			return
		}

		var sessionExerciseID int64
		err = h.db.QueryRow(`SELECT id FROM session_exercises WHERE session_id = ? AND exercise_id = ?`, sessionID, exerciseID).Scan(&sessionExerciseID)
		if err == sql.ErrNoRows {
			var position int
			h.db.QueryRow(`SELECT COALESCE(MAX(position) + 1, 0) FROM session_exercises WHERE session_id = ?`, sessionID).Scan(&position)

			res, err := h.db.Exec(`INSERT INTO session_exercises (session_id, exercise_id, name, position) VALUES (?, ?, ?, ?)`, sessionID, exerciseID, e.Exercise, position)
			if err != nil {
				writeError(w, http.StatusInternalServerError, "failed to create session exercise")
				return
			}
			sessionExerciseID, _ = res.LastInsertId()
		} else if err != nil {
			writeError(w, http.StatusInternalServerError, "failed to look up session exercise")
			return
		}

		var setNumber int
		h.db.QueryRow(`SELECT COALESCE(MAX(set_number) + 1, 1) FROM sets WHERE session_exercise_id = ?`, sessionExerciseID).Scan(&setNumber)

		if _, err := h.db.Exec(
			`INSERT INTO sets (session_exercise_id, set_number, reps, weight, duration_seconds, distance, avg_heart_rate) VALUES (?, ?, 0, 0, ?, ?, ?)`,
			sessionExerciseID, setNumber, e.DurationSeconds, e.Distance, e.AvgHeartRate,
		); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to add set")
			return
		}
		imported++
	}

	writeJSON(w, http.StatusOK, map[string]int{"imported": imported, "skipped_duplicate": skipped})
}
