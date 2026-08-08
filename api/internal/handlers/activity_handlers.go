package handlers

import (
	"database/sql"
	"net/http"
	"strconv"

	"workout-api/internal/models"
)

// This is an invite-only, single-household app — every signed-in user can see
// every other user's workouts, so none of the activity endpoints filter by
// the requesting user.

// listTodayActivity returns every user's activity for a given date, including
// users who logged nothing, so the page can show who's active and who isn't.
// The date is supplied by the caller (their local "today") rather than
// computed server-side, since the server has no notion of the caller's
// timezone.
func (h *Handlers) listTodayActivity(w http.ResponseWriter, r *http.Request) {
	date := r.URL.Query().Get("date")
	if date == "" {
		writeError(w, http.StatusBadRequest, "date is required")
		return
	}

	userRows, err := h.db.Query(`SELECT id, username, display_name FROM users ORDER BY username`)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list users")
		return
	}
	defer userRows.Close()

	type userInfo struct {
		id          int64
		username    string
		displayName string
	}
	var users []userInfo
	for userRows.Next() {
		var u userInfo
		if err := userRows.Scan(&u.id, &u.username, &u.displayName); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to read users")
			return
		}
		users = append(users, u)
	}

	sessionRows, err := h.db.Query(`
		SELECT ws.user_id, ws.notes, se.name
		FROM workout_sessions ws
		LEFT JOIN session_exercises se ON se.session_id = ws.id
		WHERE ws.performed_at = ?
		ORDER BY ws.user_id, se.position`, date)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load activity")
		return
	}
	defer sessionRows.Close()

	byUser := map[int64]*models.ActivitySession{}
	for sessionRows.Next() {
		var userID int64
		var notes string
		var exerciseName sql.NullString
		if err := sessionRows.Scan(&userID, &notes, &exerciseName); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to read activity")
			return
		}
		entry, ok := byUser[userID]
		if !ok {
			entry = &models.ActivitySession{UserID: userID, Logged: true, PerformedAt: date, Notes: notes, Exercises: []string{}}
			byUser[userID] = entry
		}
		if exerciseName.Valid {
			entry.Exercises = append(entry.Exercises, exerciseName.String)
		}
	}

	result := make([]models.ActivitySession, 0, len(users))
	for _, u := range users {
		entry, logged := byUser[u.id]
		if !logged {
			entry = &models.ActivitySession{UserID: u.id, Exercises: []string{}}
		}
		entry.Username = u.username
		entry.DisplayName = u.displayName
		result = append(result, *entry)
	}

	writeJSON(w, http.StatusOK, result)
}

// listRecentActivity returns the most recent workouts across every user.
func (h *Handlers) listRecentActivity(w http.ResponseWriter, r *http.Request) {
	limit := 20
	if v := r.URL.Query().Get("limit"); v != "" {
		if n, err := strconv.Atoi(v); err == nil && n > 0 && n <= 100 {
			limit = n
		}
	}

	rows, err := h.db.Query(`
		SELECT ws.id, ws.user_id, u.username, u.display_name, ws.performed_at, ws.notes, se.name
		FROM (
			SELECT * FROM workout_sessions ORDER BY performed_at DESC, id DESC LIMIT ?
		) ws
		JOIN users u ON u.id = ws.user_id
		LEFT JOIN session_exercises se ON se.session_id = ws.id
		ORDER BY ws.performed_at DESC, ws.id DESC, se.position`, limit)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load recent activity")
		return
	}
	defer rows.Close()

	order := []int64{}
	byID := map[int64]*models.ActivitySession{}
	for rows.Next() {
		var sessionID int64
		var s models.ActivitySession
		var exerciseName sql.NullString
		if err := rows.Scan(&sessionID, &s.UserID, &s.Username, &s.DisplayName, &s.PerformedAt, &s.Notes, &exerciseName); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to read recent activity")
			return
		}
		entry, ok := byID[sessionID]
		if !ok {
			s.Logged = true
			s.Exercises = []string{}
			entry = &s
			byID[sessionID] = entry
			order = append(order, sessionID)
		}
		if exerciseName.Valid {
			entry.Exercises = append(entry.Exercises, exerciseName.String)
		}
	}

	result := make([]models.ActivitySession, len(order))
	for i, id := range order {
		result[i] = *byID[id]
	}

	writeJSON(w, http.StatusOK, result)
}

// listActivityProgress is listProgress without the per-user filter, for
// cross-user comparison charts.
func (h *Handlers) listActivityProgress(w http.ResponseWriter, r *http.Request) {
	rows, err := h.db.Query(`
		SELECT
			u.id, u.username, u.display_name,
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
		JOIN users u ON u.id = ws.user_id
		LEFT JOIN exercises ex ON ex.id = se.exercise_id
		LEFT JOIN sets s ON s.session_exercise_id = se.id
		GROUP BY se.id
		HAVING COUNT(s.id) > 0
		ORDER BY ws.performed_at ASC`)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to load progress")
		return
	}
	defer rows.Close()

	entries := []models.ActivityProgressEntry{}
	for rows.Next() {
		var e models.ActivityProgressEntry
		var exerciseID sql.NullInt64
		if err := rows.Scan(
			&e.UserID, &e.Username, &e.DisplayName,
			&exerciseID, &e.ExerciseName, &e.ExerciseType, &e.PerformedAt,
			&e.Reps, &e.Weight, &e.Sets, &e.DurationSeconds, &e.Distance, &e.AvgHeartRate,
		); err != nil {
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
