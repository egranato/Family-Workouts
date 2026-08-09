package handlers

import (
	"encoding/json"
	"net/http"
	"strconv"

	"workout-api/internal/models"
)

func (h *Handlers) listExercises(w http.ResponseWriter, r *http.Request) {
	rows, err := h.db.Query(`SELECT id, name, video_url, exercise_type, created_at FROM exercises ORDER BY name`)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to list exercises")
		return
	}
	defer rows.Close()

	exercises := []models.Exercise{}
	for rows.Next() {
		var e models.Exercise
		if err := rows.Scan(&e.ID, &e.Name, &e.VideoURL, &e.ExerciseType, &e.CreatedAt); err != nil {
			writeError(w, http.StatusInternalServerError, "failed to read exercises")
			return
		}
		exercises = append(exercises, e)
	}

	writeJSON(w, http.StatusOK, exercises)
}

type exerciseInput struct {
	Name         string `json:"name"`
	VideoURL     string `json:"video_url"`
	ExerciseType string `json:"exercise_type"`
}

func normalizeExerciseType(t string) string {
	if t == "cardio" || t == "stretch" {
		return t
	}
	return "strength"
}

func (h *Handlers) createExercise(w http.ResponseWriter, r *http.Request) {
	var in exerciseInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil || in.Name == "" {
		writeError(w, http.StatusBadRequest, "name is required")
		return
	}

	res, err := h.db.Exec(`INSERT INTO exercises (name, video_url, exercise_type) VALUES (?, ?, ?)`, in.Name, in.VideoURL, normalizeExerciseType(in.ExerciseType))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to create exercise")
		return
	}
	id, _ := res.LastInsertId()

	writeJSON(w, http.StatusCreated, map[string]int64{"id": id})
}

func (h *Handlers) updateLibraryExercise(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid exercise id")
		return
	}

	var in exerciseInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil || in.Name == "" {
		writeError(w, http.StatusBadRequest, "name is required")
		return
	}

	res, err := h.db.Exec(`UPDATE exercises SET name = ?, video_url = ?, exercise_type = ? WHERE id = ?`, in.Name, in.VideoURL, normalizeExerciseType(in.ExerciseType), id)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to update exercise")
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		writeError(w, http.StatusNotFound, "exercise not found")
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

func (h *Handlers) deleteLibraryExercise(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid exercise id")
		return
	}

	res, err := h.db.Exec(`DELETE FROM exercises WHERE id = ?`, id)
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
