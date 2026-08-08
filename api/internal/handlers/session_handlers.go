package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"strconv"

	"workout-api/internal/auth"
	"workout-api/internal/models"
)

func (h *Handlers) listSessions(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())

	rows, err := h.db.Query(`SELECT id, user_id, performed_at, notes, created_at FROM workout_sessions WHERE user_id = ? ORDER BY performed_at DESC`, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list sessions")
		return
	}
	defer rows.Close()

	sessions := []models.WorkoutSession{}
	for rows.Next() {
		var s models.WorkoutSession
		if err := rows.Scan(&s.ID, &s.UserID, &s.PerformedAt, &s.Notes, &s.CreatedAt); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to read sessions")
			return
		}
		sessions = append(sessions, s)
	}

	writeJSON(w, http.StatusOK, sessions)
}

type sessionInput struct {
	PerformedAt string `json:"performed_at"`
	Notes       string `json:"notes"`
}

func (h *Handlers) createSession(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())

	var in sessionInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil || in.PerformedAt == "" {
		writeError(w, http.StatusBadRequest, "performed_at is required")
		return
	}

	res, err := h.db.Exec(`INSERT INTO workout_sessions (user_id, performed_at, notes) VALUES (?, ?, ?)`, userID, in.PerformedAt, in.Notes)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to create session")
		return
	}
	id, _ := res.LastInsertId()

	writeJSON(w, http.StatusCreated, map[string]int64{"id": id})
}

type exerciseWithSets struct {
	models.SessionExercise
	Sets []models.Set `json:"sets"`
}

func (h *Handlers) getSession(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid session id")
		return
	}

	var s models.WorkoutSession
	err = h.db.QueryRow(`SELECT id, user_id, performed_at, notes, created_at FROM workout_sessions WHERE id = ? AND user_id = ?`, id, userID).
		Scan(&s.ID, &s.UserID, &s.PerformedAt, &s.Notes, &s.CreatedAt)
	if err == sql.ErrNoRows {
		writeError(w, http.StatusNotFound, "session not found")
		return
	} else if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load session")
		return
	}

	exercises, err := h.loadExercises(s.ID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load exercises")
		return
	}

	writeJSON(w, http.StatusOK, map[string]interface{}{
		"session":   s,
		"exercises": exercises,
	})
}

func (h *Handlers) loadExercises(sessionID int64) ([]exerciseWithSets, error) {
	rows, err := h.db.Query(`
		SELECT se.id, se.session_id, se.exercise_id, se.name, se.position, COALESCE(ex.video_url, ''), COALESCE(ex.exercise_type, 'strength')
		FROM session_exercises se
		LEFT JOIN exercises ex ON ex.id = se.exercise_id
		WHERE se.session_id = ?
		ORDER BY se.position`, sessionID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	exercises := []exerciseWithSets{}
	for rows.Next() {
		var e exerciseWithSets
		var exerciseID sql.NullInt64
		if err := rows.Scan(&e.ID, &e.SessionID, &exerciseID, &e.Name, &e.Position, &e.VideoURL, &e.ExerciseType); err != nil {
			return nil, err
		}
		if exerciseID.Valid {
			e.ExerciseID = &exerciseID.Int64
		}
		sets, err := h.loadSets(e.ID)
		if err != nil {
			return nil, err
		}
		e.Sets = sets
		exercises = append(exercises, e)
	}
	return exercises, nil
}

func (h *Handlers) loadSets(exerciseID int64) ([]models.Set, error) {
	rows, err := h.db.Query(`SELECT id, session_exercise_id, set_number, reps, weight, duration_seconds, distance, avg_heart_rate, created_at FROM sets WHERE session_exercise_id = ? ORDER BY set_number`, exerciseID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	sets := []models.Set{}
	for rows.Next() {
		var s models.Set
		if err := rows.Scan(&s.ID, &s.SessionExerciseID, &s.SetNumber, &s.Reps, &s.Weight, &s.DurationSeconds, &s.Distance, &s.AvgHeartRate, &s.CreatedAt); err != nil {
			return nil, err
		}
		sets = append(sets, s)
	}
	return sets, nil
}

func (h *Handlers) updateSession(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid session id")
		return
	}

	var in sessionInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil || in.PerformedAt == "" {
		writeError(w, http.StatusBadRequest, "performed_at is required")
		return
	}

	res, err := h.db.Exec(`UPDATE workout_sessions SET performed_at = ?, notes = ? WHERE id = ? AND user_id = ?`, in.PerformedAt, in.Notes, id, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to update session")
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		writeError(w, http.StatusNotFound, "session not found")
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

func (h *Handlers) deleteSession(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid session id")
		return
	}

	res, err := h.db.Exec(`DELETE FROM workout_sessions WHERE id = ? AND user_id = ?`, id, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to delete session")
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		writeError(w, http.StatusNotFound, "session not found")
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
