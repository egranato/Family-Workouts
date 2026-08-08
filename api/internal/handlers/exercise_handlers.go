package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"strconv"

	"workout-api/internal/auth"
)

type sessionExerciseInput struct {
	ExerciseID int64 `json:"exercise_id"`
	Position   int   `json:"position"`
}

func (h *Handlers) addExercise(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())
	sessionID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid session id")
		return
	}

	if !h.userOwnsSession(sessionID, userID) {
		writeError(w, http.StatusNotFound, "session not found")
		return
	}

	var in sessionExerciseInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil || in.ExerciseID == 0 {
		writeError(w, http.StatusBadRequest, "exercise_id is required")
		return
	}

	var name string
	if err := h.db.QueryRow(`SELECT name FROM exercises WHERE id = ?`, in.ExerciseID).Scan(&name); err == sql.ErrNoRows {
		writeError(w, http.StatusBadRequest, "exercise not found")
		return
	} else if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to look up exercise")
		return
	}

	res, err := h.db.Exec(`INSERT INTO session_exercises (session_id, exercise_id, name, position) VALUES (?, ?, ?, ?)`, sessionID, in.ExerciseID, name, in.Position)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to add exercise")
		return
	}
	id, _ := res.LastInsertId()

	writeJSON(w, http.StatusCreated, map[string]int64{"id": id})
}

func (h *Handlers) deleteSessionExercise(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())
	exerciseID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid exercise id")
		return
	}

	res, err := h.db.Exec(`DELETE FROM session_exercises WHERE id = ? AND session_id IN (SELECT id FROM workout_sessions WHERE user_id = ?)`, exerciseID, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to delete exercise")
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		writeError(w, http.StatusNotFound, "exercise not found")
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

type setInput struct {
	SetNumber       int     `json:"set_number"`
	Reps            int     `json:"reps"`
	Weight          float64 `json:"weight"`
	DurationSeconds int     `json:"duration_seconds"`
	Distance        float64 `json:"distance"`
	AvgHeartRate    int     `json:"avg_heart_rate"`
}

func (h *Handlers) addSet(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())
	exerciseID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid exercise id")
		return
	}

	if !h.userOwnsExercise(exerciseID, userID) {
		writeError(w, http.StatusNotFound, "exercise not found")
		return
	}

	var in setInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	if in.Reps <= 0 && in.DurationSeconds <= 0 && in.Distance <= 0 {
		writeError(w, http.StatusBadRequest, "reps, duration, or distance is required")
		return
	}

	res, err := h.db.Exec(
		`INSERT INTO sets (session_exercise_id, set_number, reps, weight, duration_seconds, distance, avg_heart_rate) VALUES (?, ?, ?, ?, ?, ?, ?)`,
		exerciseID, in.SetNumber, in.Reps, in.Weight, in.DurationSeconds, in.Distance, in.AvgHeartRate,
	)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to add set")
		return
	}
	id, _ := res.LastInsertId()

	writeJSON(w, http.StatusCreated, map[string]int64{"id": id})
}

func (h *Handlers) deleteSet(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())
	setID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid set id")
		return
	}

	res, err := h.db.Exec(`DELETE FROM sets WHERE id = ? AND session_exercise_id IN (
		SELECT se.id FROM session_exercises se
		JOIN workout_sessions ws ON ws.id = se.session_id
		WHERE ws.user_id = ?
	)`, setID, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to delete set")
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		writeError(w, http.StatusNotFound, "set not found")
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

func (h *Handlers) userOwnsSession(sessionID, userID int64) bool {
	var id int64
	err := h.db.QueryRow(`SELECT id FROM workout_sessions WHERE id = ? AND user_id = ?`, sessionID, userID).Scan(&id)
	return err == nil
}

func (h *Handlers) userOwnsExercise(exerciseID, userID int64) bool {
	var id int64
	err := h.db.QueryRow(`SELECT se.id FROM session_exercises se JOIN workout_sessions ws ON ws.id = se.session_id WHERE se.id = ? AND ws.user_id = ?`, exerciseID, userID).Scan(&id)
	return err == nil
}
