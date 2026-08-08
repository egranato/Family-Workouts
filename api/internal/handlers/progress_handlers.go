package handlers

import (
	"database/sql"
	"net/http"

	"workout-api/internal/auth"
	"workout-api/internal/models"
)

// listProgress returns one summary row per logged exercise per day, across the
// user's whole history, for charting trends over time. Only session-exercises
// with at least one set are included — an added-but-never-logged exercise
// shouldn't show up as a zeroed data point.
func (h *Handlers) listProgress(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())

	rows, err := h.db.Query(`
		SELECT
			se.exercise_id,
			se.name,
			COALESCE(ex.exercise_type, 'strength'),
			ws.performed_at,
			COALESCE(SUM(s.reps), 0),
			COALESCE(MAX(s.weight), 0),
			COUNT(s.id),
			COALESCE(SUM(s.duration_seconds), 0),
			COALESCE(SUM(s.distance), 0),
			COALESCE(AVG(NULLIF(s.avg_heart_rate, 0)), 0)
		FROM session_exercises se
		JOIN workout_sessions ws ON ws.id = se.session_id
		LEFT JOIN exercises ex ON ex.id = se.exercise_id
		LEFT JOIN sets s ON s.session_exercise_id = se.id
		WHERE ws.user_id = ?
		GROUP BY se.id
		HAVING COUNT(s.id) > 0
		ORDER BY ws.performed_at ASC`, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load progress")
		return
	}
	defer rows.Close()

	entries := []models.ProgressEntry{}
	for rows.Next() {
		var e models.ProgressEntry
		var exerciseID sql.NullInt64
		if err := rows.Scan(&exerciseID, &e.ExerciseName, &e.ExerciseType, &e.PerformedAt, &e.Reps, &e.Weight, &e.Sets, &e.DurationSeconds, &e.Distance, &e.AvgHeartRate); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to read progress")
			return
		}
		if exerciseID.Valid {
			e.ExerciseID = &exerciseID.Int64
		}
		entries = append(entries, e)
	}

	writeJSON(w, http.StatusOK, entries)
}
