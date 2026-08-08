package handlers

import (
	"encoding/json"
	"net/http"

	"workout-api/internal/auth"
)

func (h *Handlers) getMe(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())

	var username, displayName string
	var isAdmin bool
	err := h.db.QueryRow(`SELECT username, display_name, is_admin FROM users WHERE id = ?`, userID).Scan(&username, &displayName, &isAdmin)
	if err != nil {
		writeError(w, http.StatusNotFound, "user not found")
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"id":           userID,
		"username":     username,
		"display_name": displayName,
		"is_admin":     isAdmin,
	})
}

type updateProfileInput struct {
	DisplayName string `json:"display_name"`
	Username    string `json:"username"`
}

func (h *Handlers) updateProfile(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())

	var in updateProfileInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil || in.DisplayName == "" || in.Username == "" {
		writeError(w, http.StatusBadRequest, "display_name and username are required")
		return
	}

	if _, err := h.db.Exec(`UPDATE users SET display_name = ?, username = ? WHERE id = ?`, in.DisplayName, in.Username, userID); err != nil {
		writeError(w, http.StatusConflict, "username already taken")
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"display_name": in.DisplayName, "username": in.Username})
}

type changePasswordInput struct {
	CurrentPassword string `json:"current_password"`
	NewPassword     string `json:"new_password"`
}

func (h *Handlers) changePassword(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID(r.Context())

	var in changePasswordInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil || in.CurrentPassword == "" || len(in.NewPassword) < 8 {
		writeError(w, http.StatusBadRequest, "current_password is required and new_password must be at least 8 characters")
		return
	}

	var hash string
	if err := h.db.QueryRow(`SELECT password_hash FROM users WHERE id = ?`, userID).Scan(&hash); err != nil {
		writeError(w, http.StatusNotFound, "user not found")
		return
	}
	if !h.auth.CheckPassword(hash, in.CurrentPassword) {
		writeError(w, http.StatusUnauthorized, "current password is incorrect")
		return
	}

	newHash, err := h.auth.HashPassword(in.NewPassword)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to hash password")
		return
	}

	if _, err := h.db.Exec(`UPDATE users SET password_hash = ? WHERE id = ?`, newHash, userID); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to update password")
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
